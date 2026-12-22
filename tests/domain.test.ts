import { strict as assert } from "node:assert";
import { test } from "node:test";
import { addDays, dateNumber, eligibleForRefund, indiaToday, intervalsOverlap, paymentDisposition, quote, stayNights } from "../src/lib/domain.ts";

test("dates reject impossible dates and enforce stay limits without timezone drift", () => {
  assert.throws(() => dateNumber("2027-02-29"));
  assert.throws(() => dateNumber("2027-2-01"));
  assert.equal(stayNights("2028-02-28", "2028-03-01", "2028-02-01"), 2);
  assert.throws(() => stayNights("2027-02-01", "2027-02-01", "2027-02-01"));
  assert.throws(() => stayNights("2027-01-31", "2027-02-02", "2027-02-01"));
  assert.equal(stayNights("2027-02-01", "2027-03-03", "2027-02-01"), 30);
  assert.throws(() => stayNights("2027-02-01", "2027-03-04", "2027-02-01"));
  assert.throws(() => stayNights("2028-02-02", "2028-02-03", "2027-02-01"));
  assert.equal(addDays("2027-12-31", 1), "2028-01-01");
});

test("booking today changes at midnight in India, not UTC", () => {
  assert.equal(indiaToday(new Date("2027-01-01T18:29:59Z")), "2027-01-01");
  assert.equal(indiaToday(new Date("2027-01-01T18:30:00Z")), "2027-01-02");
});

test("token uses integer paise and cannot exceed the stay total", () => {
  assert.deepEqual(quote(3, 1234.56, 500), { totalPaise: 370368, tokenPaise: 50000, balancePaise: 320368 });
  assert.deepEqual(quote(1, 1000, 2000), { totalPaise: 100000, tokenPaise: 100000, balancePaise: 0 });
  assert.throws(() => quote(1, 0, 500));
});

test("checkout is exclusive so back-to-back stays do not overlap", () => {
  assert.equal(intervalsOverlap("2027-01-01", "2027-01-03", "2027-01-03", "2027-01-05"), false);
  assert.equal(intervalsOverlap("2027-01-01", "2027-01-04", "2027-01-03", "2027-01-05"), true);
  assert.equal(intervalsOverlap("2027-01-01", "2027-01-10", "2027-01-03", "2027-01-05"), true);
});

test("full refund includes the exact seven-day cutoff and excludes one millisecond later", () => {
  assert.equal(eligibleForRefund("2027-01-15", new Date("2027-01-07T18:30:00.000Z")), true);
  assert.equal(eligibleForRefund("2027-01-15", new Date("2027-01-07T18:30:00.001Z")), false);
  assert.equal(eligibleForRefund("2027-01-15", new Date("2027-01-14T18:30:00.000Z")), false);
});

test("only an active unoccupied hold can become confirmed; retries preserve terminal states", () => {
  const expires = new Date("2027-01-01T10:15:00Z");
  assert.equal(paymentDisposition("pending", expires, new Date("2027-01-01T10:14:59Z"), false), "confirmed");
  assert.equal(paymentDisposition("pending", expires, expires, false), "refund_required");
  assert.equal(paymentDisposition("pending", expires, new Date("2027-01-01T10:14:00Z"), true), "refund_required");
  assert.equal(paymentDisposition("expired", expires, new Date("2027-01-01T10:14:00Z"), false), "refund_required");
  for (const status of ["confirmed", "cancelled", "refund_required"]) {
    assert.equal(paymentDisposition(status, expires, new Date("2027-01-01T10:16:00Z"), true), "unchanged");
  }
});
