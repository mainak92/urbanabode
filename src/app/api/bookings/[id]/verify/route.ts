import { NextResponse } from "next/server";
import { z } from "zod";
import { accessInput, applyPayment, authenticatedBooking } from "@/lib/bookings";
import { transaction } from "@/lib/db";
import { BookingError } from "@/lib/domain";
import { apiError, readJson, sameOrigin } from "@/lib/http";
import { getPayment, validSignature } from "@/lib/razorpay";

const verifyInput = accessInput.extend({
  paymentId: z.string().regex(/^pay_[a-zA-Z0-9]+$/),
  signature: z.string().regex(/^[a-f0-9]{64}$/),
});
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    sameOrigin(request);
    const input = verifyInput.parse(await readJson(request));
    const booking = await authenticatedBooking((await context.params).id, input.token);
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!booking.order_id || !secret ||
      !validSignature(`${booking.order_id}|${input.paymentId}`, input.signature, secret)) {
      throw new BookingError("Payment verification failed. Please contact Urban Abode.", 400);
    }
    const payment = await getPayment(input.paymentId);
    if (payment.order_id !== booking.order_id) throw new BookingError("Payment order mismatch.", 400);
    const status = await transaction((client) => applyPayment(client, payment));
    return NextResponse.json({ status }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
