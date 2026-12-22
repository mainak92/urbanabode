import { NextResponse } from "next/server";
import { z } from "zod";
import { applyPayment } from "@/lib/bookings";
import { transaction } from "@/lib/db";
import { BookingError } from "@/lib/domain";
import { apiError } from "@/lib/http";
import { validSignature } from "@/lib/razorpay";

const paymentSchema = z.object({
  id: z.string(), order_id: z.string(), amount: z.number(), currency: z.string(), status: z.literal("captured"),
});
const envelopeSchema = z.object({ event: z.string(), payload: z.record(z.string(), z.unknown()) });
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new BookingError("Webhook is not configured.", 503);
    const raw = await request.text();
    if (raw.length > 65_536) throw new BookingError("Webhook is too large.", 413);
    if (!validSignature(raw, request.headers.get("x-razorpay-signature") ?? "", secret)) {
      throw new BookingError("Invalid webhook signature.", 400);
    }
    const eventId = request.headers.get("x-razorpay-event-id");
    if (!eventId || eventId.length > 200) throw new BookingError("Missing webhook event ID.");
    const event = envelopeSchema.parse(JSON.parse(raw));
    await transaction(async (client) => {
      const inserted = await client.query("INSERT INTO webhook_events(id) VALUES($1) ON CONFLICT DO NOTHING RETURNING id", [eventId]);
      if (!inserted.rowCount) return;
      if (event.event === "payment.captured") {
        const payment = z.object({ entity: paymentSchema }).parse(event.payload.payment).entity;
        await applyPayment(client, payment);
      } else if (event.event === "refund.processed" || event.event === "refund.failed") {
        const refund = z.object({ entity: z.object({ id: z.string(), payment_id: z.string() }) })
          .parse(event.payload.refund).entity;
        await client.query(`UPDATE bookings SET refund_id=$1,
          refund_status=CASE WHEN refund_status='processed' THEN 'processed' ELSE $3 END
          WHERE payment_id=$2 AND status='cancelled' AND refund_status IS NOT NULL
          AND (refund_id IS NULL OR refund_id=$1)`,
        [refund.id, refund.payment_id, event.event === "refund.processed" ? "processed" : "failed"]);
      }
    });
    return NextResponse.json({ received: true });
  } catch (error) { return apiError(error); }
}
