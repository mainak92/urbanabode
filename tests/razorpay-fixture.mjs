import { randomBytes } from "node:crypto";

if (process.env.URBAN_ABODE_INTEGRATION_TEST !== "1") {
  throw new Error("The Razorpay fixture must only be loaded by the integration test.");
}
const originalFetch = globalThis.fetch;
const orders = new Map();
globalThis.fetch = async (input, init) => {
  const url = String(input);
  if (!url.startsWith("https://api.razorpay.com/v1/")) return originalFetch(input, init);
  const path = url.slice("https://api.razorpay.com/v1/".length);
  if (path === "orders") {
    const body = JSON.parse(init.body);
    const suffix = randomBytes(8).toString("hex");
    const order = { id: `order_${suffix}`, amount: body.amount, currency: "INR" };
    orders.set(suffix, order);
    return Response.json(order);
  }
  if (/^payments\/pay_[a-f0-9]+\/refund$/.test(path)) {
    if (JSON.parse(init.body).amount === 33_300) {
      return Response.json({ error: "Synthetic refund failure" }, { status: 502 });
    }
    return Response.json({ id: `rfnd_${randomBytes(8).toString("hex")}`, status: "pending" });
  }
  if (/^payments\/pay_[a-f0-9]+$/.test(path)) {
    const suffix = path.split("pay_")[1];
    const order = orders.get(suffix);
    if (!order) return Response.json({ error: "Missing fixture order" }, { status: 404 });
    return Response.json({ id: `pay_${suffix}`, order_id: order.id, amount: order.amount, currency: "INR", status: "captured" });
  }
  throw new Error(`Unhandled Razorpay fixture request: ${path}`);
};
