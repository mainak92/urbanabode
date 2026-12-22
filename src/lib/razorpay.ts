import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { BookingError } from "./domain";

async function razorpay(path: string, method: "GET" | "POST", body?: object) {
  const { RAZORPAY_KEY_ID: key, RAZORPAY_KEY_SECRET: secret } = process.env;
  if (!key || !secret) throw new BookingError("Payments are not yet configured.", 503);
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method,
    headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    console.error("Razorpay request failed:", path, response.status);
    throw new BookingError("The payment provider could not complete this request. Please try again or contact Urban Abode.", 502);
  }
  return response.json() as Promise<unknown>;
}

export async function createOrder(id: string, amount: number) {
  return z.object({ id: z.string(), amount: z.number(), currency: z.literal("INR") }).parse(
    await razorpay("orders", "POST", { amount, currency: "INR", receipt: id, notes: { booking_id: id } }),
  );
}

export async function getPayment(id: string) {
  if (!/^pay_[a-zA-Z0-9]+$/.test(id)) throw new BookingError("Invalid payment reference.");
  return z.object({
    id: z.string(), order_id: z.string(), amount: z.number(), currency: z.string(), status: z.string(),
  }).parse(await razorpay(`payments/${id}`, "GET"));
}

export async function refundPayment(paymentId: string, amount: number, bookingId: string) {
  return z.object({ id: z.string(), status: z.enum(["pending", "processed", "failed"]) }).parse(
    await razorpay(`payments/${paymentId}/refund`, "POST", {
      amount, notes: { booking_id: bookingId }, receipt: bookingId,
    }),
  );
}

export function validSignature(payload: string, signature: string, secret: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(payload).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
