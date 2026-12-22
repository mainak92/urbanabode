import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createHmac, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import pg from "pg";
import { addDays, indiaToday } from "../src/lib/domain.ts";

type Order = { id: string; token: string; orderId: string; amount: number; total: number };
const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("hex");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("transactional bookings and payment lifecycle with PostgreSQL and mocked Razorpay", {
  skip: !process.env.TEST_DATABASE_URL,
  timeout: 90_000,
}, async (t) => {
  const schema = `urbanabode_test_${randomBytes(8).toString("hex")}`;
  const root = fileURLToPath(new URL("..", import.meta.url));
  const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const connection = new URL(process.env.TEST_DATABASE_URL!);
  connection.searchParams.set("options", `-c search_path=${schema}`);
  const pool = new pg.Pool({ connectionString: connection.toString() });
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const address = socket.address();
  if (!address || typeof address === "string") throw new Error("Missing test server port.");
  const port = address.port;
  await new Promise<void>((resolve) => socket.close(() => resolve()));
  const base = `http://localhost:${port}`;
  const paymentSecret = "synthetic-test-payment-secret";
  const webhookSecret = "synthetic-test-webhook-secret";
  let output = "";
  await admin.query(`CREATE SCHEMA ${schema}`);
  const server = spawn(process.execPath, [
    "--import", new URL("./razorpay-fixture.mjs", import.meta.url).href,
    fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url)),
    "start", "--port", String(port),
  ], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: connection.toString(), SITE_URL: base,
      RAZORPAY_KEY_ID: "rzp_test_synthetic", RAZORPAY_KEY_SECRET: paymentSecret,
      RAZORPAY_WEBHOOK_SECRET: webhookSecret, URBAN_ABODE_INTEGRATION_TEST: "1",
      PROPERTY_CONFIG: JSON.stringify(Object.fromEntries(["urban-abode", "the-nest", "serene-villa"]
        .map((id) => [id, { nightlyRate: 1000, tokenAmount: id === "serene-villa" ? 333 : 250, maxGuests: 4 }]))) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (value) => { output += String(value); });
  server.stderr.on("data", (value) => { output += String(value); });

  async function post(path: string, body: object) {
    return fetch(`${base}${path}`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify(body) });
  }
  const checkIn = addDays(indiaToday(), 20);
  const checkOut = addDays(checkIn, 3);
  async function reserve(propertyId: string, from = checkIn, to = checkOut) {
    return post("/api/bookings", { propertyId, checkIn: from, checkOut: to, guests: 2,
      name: "Synthetic Guest", email: `${randomBytes(8).toString("hex")}@example.test`,
      phone: "9999999999", acceptedPolicy: true, total: 1, amount: 1 });
  }
  async function get(order: Order) {
    const response = await fetch(`${base}/api/bookings/${order.id}`, { headers: { Authorization: `Bearer ${order.token}` } });
    assert.equal(response.status, 200);
    return response.json();
  }
  async function verify(order: Order) {
    const paymentId = order.orderId.replace("order_", "pay_");
    return post(`/api/bookings/${order.id}/verify`, { token: order.token, paymentId,
      signature: sign(`${order.orderId}|${paymentId}`, paymentSecret) });
  }
  async function webhook(event: string, payload: object, eventId = randomBytes(12).toString("hex")) {
    const body = JSON.stringify({ event, payload });
    return fetch(`${base}/api/razorpay/webhook`, { method: "POST", body,
      headers: { "Content-Type": "application/json", "x-razorpay-event-id": eventId,
        "x-razorpay-signature": sign(body, webhookSecret) } });
  }
  const captured = (order: Order) => ({ payment: { entity: { id: order.orderId.replace("order_", "pay_"),
    order_id: order.orderId, amount: order.amount, currency: "INR", status: "captured" } } });

  try {
    await pool.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { ready = (await fetch(base)).ok; } catch (error) {
        if (server.exitCode !== null) throw new Error(`Test server exited: ${output}`, { cause: error });
      }
      if (ready) break;
      await wait(100);
    }
    assert.ok(ready, `Test server did not become ready: ${output}`);

    await t.test("simultaneous requests allocate exactly six Nest units and reject the seventh", async () => {
      const attempts = await Promise.all(Array.from({ length: 7 }, () => reserve("the-nest")));
      assert.equal(attempts.filter((response) => response.status === 201).length, 6);
      assert.equal(attempts.filter((response) => response.status === 409).length, 1);
      const units = await pool.query("SELECT count(DISTINCT unit_id) AS count FROM bookings WHERE property_id='the-nest'");
      assert.equal(Number(units.rows[0].count), 6);
      const availability = await fetch(`${base}/api/availability?propertyId=the-nest&from=${checkIn}&to=${checkOut}`);
      assert.equal(availability.status, 200);
      assert.deepEqual((await availability.json()).blockedDates, [checkIn, addDays(checkIn, 1), addDays(checkIn, 2)]);
      assert.equal((await reserve("the-nest", checkOut, addDays(checkOut, 2))).status, 201);
    });

    const response = await reserve("urban-abode");
    assert.equal(response.status, 201, await response.clone().text());
    const order: Order = await response.json();
    await t.test("server pricing ignores client totals; access and signatures are verified", async () => {
      assert.equal(order.amount, 25_000);
      assert.equal(order.total, 300_000);
      assert.equal((await fetch(`${base}/api/bookings/${order.id}`)).status, 404);
      const invalid = await post(`/api/bookings/${order.id}/verify`, { token: order.token,
        paymentId: order.orderId.replace("order_", "pay_"), signature: "0".repeat(64) });
      assert.equal(invalid.status, 400);
      const valid = await verify(order);
      assert.equal(valid.status, 200, await valid.clone().text());
      assert.equal((await get(order)).status, "confirmed");
      assert.equal((await get(order)).balance, 275_000);
    });
    await t.test("replayed callbacks and concurrent duplicate webhooks are idempotent", async () => {
      assert.equal((await verify(order)).status, 200);
      const eventId = randomBytes(12).toString("hex");
      const duplicates = await Promise.all([webhook("payment.captured", captured(order), eventId),
        webhook("payment.captured", captured(order), eventId)]);
      assert.deepEqual(duplicates.map((item) => item.status), [200, 200]);
      assert.equal((await get(order)).status, "confirmed");
      const count = await pool.query("SELECT count(*) FROM webhook_events WHERE id=$1", [eventId]);
      assert.equal(Number(count.rows[0].count), 1);
      const badAmount = captured(order);
      badAmount.payment.entity.amount = 1;
      assert.equal((await webhook("payment.captured", badAmount)).status, 409);
    });
    await t.test("eligible cancellation requests one refund and processed webhook updates it", async () => {
      const cancelled = await post(`/api/bookings/${order.id}/cancel`, { token: order.token });
      assert.equal(cancelled.status, 200, await cancelled.clone().text());
      const data = await cancelled.json();
      assert.equal(data.status, "cancelled");
      assert.equal(data.refundStatus, "requested");
      const row = await pool.query("SELECT refund_id FROM bookings WHERE id=$1", [order.id]);
      assert.equal((await post(`/api/bookings/${order.id}/cancel`, { token: order.token })).status, 200);
      const repeat = await pool.query("SELECT refund_id FROM bookings WHERE id=$1", [order.id]);
      assert.equal(repeat.rows[0].refund_id, row.rows[0].refund_id);
      assert.equal((await webhook("refund.processed", { refund: { entity: {
        id: row.rows[0].refund_id, payment_id: order.orderId.replace("order_", "pay_"),
      } } })).status, 200);
      assert.equal((await get(order)).refundStatus, "processed");
    });
    await t.test("late captures never displace a newer reservation", async () => {
      const old: Order = await (await reserve("serene-villa")).json();
      await pool.query("UPDATE bookings SET expires_at=now()-interval '1 minute' WHERE id=$1", [old.id]);
      const nextResponse = await reserve("serene-villa");
      assert.equal(nextResponse.status, 201);
      const newer: Order = await nextResponse.json();
      assert.equal((await webhook("payment.captured", captured(old))).status, 200);
      assert.equal((await get(old)).status, "refund_required");
      assert.equal((await get(newer)).status, "pending");
      assert.equal((await verify(newer)).status, 200);
      assert.equal((await get(newer)).status, "confirmed");
    });
    await t.test("a capture after cancellation of an unpaid hold remains visible for refund review", async () => {
      const unpaid: Order = await (await reserve("urban-abode", addDays(checkIn, 5), addDays(checkIn, 7))).json();
      assert.equal((await post(`/api/bookings/${unpaid.id}/cancel`, { token: unpaid.token })).status, 200);
      assert.equal((await webhook("payment.captured", captured(unpaid))).status, 200);
      assert.equal((await get(unpaid)).status, "refund_required");
      assert.equal((await get(unpaid)).paid, true);
    });
    await t.test("cancellation within seven days forfeits the token", async () => {
      const soon: Order = await (await reserve("urban-abode", addDays(indiaToday(), 2), addDays(indiaToday(), 4))).json();
      assert.equal((await verify(soon)).status, 200);
      const result = await post(`/api/bookings/${soon.id}/cancel`, { token: soon.token });
      assert.equal(result.status, 200);
      assert.equal((await result.json()).refundStatus, null);
    });
    await t.test("provider refund failure is explicit without undoing cancellation or hiding payment", async () => {
      const failedRefund: Order = await (await reserve("serene-villa", addDays(checkIn, 5), addDays(checkIn, 7))).json();
      assert.equal((await verify(failedRefund)).status, 200);
      const failed = await post(`/api/bookings/${failedRefund.id}/cancel`, { token: failedRefund.token });
      assert.equal(failed.status, 502);
      assert.match((await failed.json()).error, /payment provider/);
      const data = await get(failedRefund);
      assert.equal(data.status, "cancelled");
      assert.equal(data.refundStatus, "requested");
      assert.equal(data.paid, true);
    });
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const exited = once(server, "exit");
      server.kill();
      await exited;
    }
    await pool.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
