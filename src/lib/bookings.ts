import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import type { PoolClient } from "pg";
import { db, lockProperty, transaction } from "./db";
import { bookableProperty } from "./config";
import { findProperty } from "./properties";
import { addDays, BookingError, dateNumber, DAY_MS, eligibleForRefund, HOLD_MINUTES, indiaToday, paymentDisposition, quote, stayNights } from "./domain";
import { createOrder, refundPayment } from "./razorpay";

export const bookingInput = z.object({
  propertyId: z.string(),
  checkIn: z.string(),
  checkOut: z.string(),
  guests: z.number().int().positive(),
  name: z.string().trim().min(2).max(100),
  email: z.email().max(254).transform((value) => value.toLowerCase()),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{10,20}$/),
  acceptedPolicy: z.literal(true),
});
export const accessInput = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) });

type BookingRow = {
  id: string; access_hash: string; property_id: string; unit_id: string;
  check_in: string; check_out: string; guests: number; guest_name: string;
  guest_email: string; guest_phone: string; total_paise: string; token_paise: string;
  status: string; expires_at: Date; order_id: string | null; payment_id: string | null;
  refund_id: string | null; refund_status: string | null;
};
const selectBooking = "SELECT *, to_char(check_in, 'YYYY-MM-DD') AS check_in, to_char(check_out, 'YYYY-MM-DD') AS check_out FROM bookings";
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function authenticatedBooking(id: string, token: string, client?: PoolClient) {
  if (!z.uuid().safeParse(id).success || !accessInput.safeParse({ token }).success) {
    throw new BookingError("Reservation link is invalid.", 404);
  }
  const result = await (client ?? db()).query<BookingRow>(
    `${selectBooking} WHERE id=$1 AND access_hash=$2`, [id, hashToken(token)],
  );
  if (!result.rows[0]) throw new BookingError("Reservation not found. Check your private reservation link.", 404);
  return result.rows[0];
}

export async function availability(propertyId: string, from: string, to: string) {
  const property = bookableProperty(propertyId);
  const days = (dateNumber(to) - dateNumber(from)) / DAY_MS;
  if (from < indiaToday() || from > addDays(indiaToday(), 365) || days < 1 || days > 93) {
    throw new BookingError("Choose an availability window within the next year, up to 93 days.");
  }
  const result = await db().query<{ day: string }>(`
    SELECT to_char(day, 'YYYY-MM-DD') AS day
    FROM generate_series($2::date, $3::date - 1, interval '1 day') AS day
    WHERE (
      SELECT count(DISTINCT unit_id) FROM bookings
      WHERE property_id=$1 AND check_in<=day::date AND check_out>day::date
        AND (status='confirmed' OR (status='pending' AND expires_at>now()))
    ) >= $4`, [propertyId, from, to, property.inventory.length]);
  return { blockedDates: result.rows.map((row) => row.day) };
}

export async function reserve(input: z.infer<typeof bookingInput>) {
  const property = bookableProperty(input.propertyId);
  const nights = stayNights(input.checkIn, input.checkOut);
  if (input.guests > property.maxGuests) throw new BookingError(`This stay allows up to ${property.maxGuests} guests.`);
  const pricing = quote(nights, property.nightlyRate, property.tokenAmount);
  const id = randomUUID();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + HOLD_MINUTES * 60_000);
  await transaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`guest:${input.email}`]);
    const recent = await client.query<{ count: string }>(
      "SELECT count(*) FROM bookings WHERE guest_email=$1 AND created_at>now()-interval '1 hour'", [input.email],
    );
    if (Number(recent.rows[0].count) >= 5) throw new BookingError("Too many booking attempts. Please wait an hour or contact us.", 429);
    await lockProperty(client, property.id);
    const occupied = await client.query<{ unit_id: string }>(`
      SELECT unit_id FROM bookings WHERE property_id=$1 AND check_in<$3 AND check_out>$2
      AND (status='confirmed' OR (status='pending' AND expires_at>now()))`,
    [property.id, input.checkIn, input.checkOut]);
    const unit = property.inventory.find((unit) => !occupied.rows.some((row) => row.unit_id === unit));
    if (!unit) throw new BookingError("These dates have just been booked. Please select another stay.", 409);
    await client.query(`
      INSERT INTO bookings(id,access_hash,property_id,unit_id,check_in,check_out,guests,
        guest_name,guest_email,guest_phone,total_paise,token_paise,expires_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [id, hashToken(token), property.id, unit, input.checkIn, input.checkOut, input.guests,
      input.name, input.email, input.phone, pricing.totalPaise, pricing.tokenPaise, expiresAt]);
  });
  try {
    const order = await createOrder(id, pricing.tokenPaise);
    if (order.amount !== pricing.tokenPaise) throw new Error("Razorpay order amount mismatch.");
    await db().query("UPDATE bookings SET order_id=$2 WHERE id=$1", [id, order.id]);
    return { id, token, orderId: order.id, amount: pricing.tokenPaise, total: pricing.totalPaise,
      keyId: process.env.RAZORPAY_KEY_ID!, expiresAt: expiresAt.toISOString() };
  } catch (error) {
    await db().query("UPDATE bookings SET status='expired' WHERE id=$1 AND status='pending'", [id]);
    throw error;
  }
}

export type CapturedPayment = { id: string; order_id: string; amount: number; currency: string; status: string };

export async function applyPayment(client: PoolClient, payment: CapturedPayment) {
  const initial = await client.query<BookingRow>(`${selectBooking} WHERE order_id=$1`, [payment.order_id]);
  if (!initial.rows[0]) throw new BookingError("Payment order was not found. Please contact Urban Abode.", 404);
  await lockProperty(client, initial.rows[0].property_id);
  const result = await client.query<BookingRow>(`${selectBooking} WHERE order_id=$1 FOR UPDATE`, [payment.order_id]);
  const booking = result.rows[0];
  if (payment.currency !== "INR" || payment.amount !== Number(booking.token_paise)) {
    throw new BookingError("Payment amount does not match the reservation. Please contact Urban Abode.", 409);
  }
  if (payment.status !== "captured") throw new BookingError("Payment is not captured yet. Check your reservation again shortly.", 409);
  if (booking.payment_id && booking.payment_id !== payment.id) {
    throw new BookingError("A different payment is already attached to this reservation.", 409);
  }
  const occupied = await client.query(`
    SELECT id FROM bookings WHERE id<>$1 AND property_id=$2 AND unit_id=$3
      AND check_in<$5 AND check_out>$4
      AND (status='confirmed' OR (status='pending' AND expires_at>now()))`,
  [booking.id, booking.property_id, booking.unit_id, booking.check_in, booking.check_out]);
  const disposition = paymentDisposition(booking.status, booking.expires_at, new Date(), occupied.rowCount !== 0);
  if (disposition === "unchanged") {
    // A capture after a guest cancels an unpaid hold must not be lost.
    if (booking.status === "cancelled" && !booking.payment_id) {
      await client.query("UPDATE bookings SET payment_id=$2,status='refund_required' WHERE id=$1", [booking.id, payment.id]);
      return "refund_required";
    }
    return booking.status;
  }
  await client.query("UPDATE bookings SET status=$2,payment_id=$3 WHERE id=$1", [booking.id, disposition, payment.id]);
  return disposition;
}

export function bookingView(booking: BookingRow) {
  const status = booking.status === "pending" && booking.expires_at <= new Date() ? "expired" : booking.status;
  return {
    id: booking.id, property: findProperty(booking.property_id)?.name, unit: booking.unit_id,
    checkIn: booking.check_in, checkOut: booking.check_out, guests: booking.guests, name: booking.guest_name,
    total: Number(booking.total_paise), tokenAmount: Number(booking.token_paise),
    balance: Number(booking.total_paise) - (booking.payment_id ? Number(booking.token_paise) : 0),
    paid: Boolean(booking.payment_id), status, expiresAt: booking.expires_at.toISOString(),
    refundStatus: booking.refund_status, refundEligible: eligibleForRefund(booking.check_in),
  };
}

export async function cancelReservation(id: string, token: string) {
  const refund = await transaction(async (client) => {
    const original = await authenticatedBooking(id, token, client);
    await lockProperty(client, original.property_id);
    const result = await client.query<BookingRow>(`${selectBooking} WHERE id=$1 FOR UPDATE`, [id]);
    const booking = result.rows[0];
    if (booking.status === "cancelled") return null;
    if (booking.status === "refund_required") throw new BookingError("Your payment needs a manual refund review. Please call Urban Abode.", 409);
    const refundable = Boolean(booking.payment_id) && eligibleForRefund(booking.check_in);
    await client.query(
      "UPDATE bookings SET status='cancelled',cancelled_at=now(),refund_status=$2 WHERE id=$1",
      [id, refundable ? "requested" : null],
    );
    return refundable ? { paymentId: booking.payment_id!, amount: Number(booking.token_paise) } : null;
  });
  if (refund) {
    // Do not automatically retry an ambiguous provider response: staff must reconcile it first.
    const result = await refundPayment(refund.paymentId, refund.amount, id);
    await db().query(`UPDATE bookings SET refund_id=$2,
      refund_status=CASE WHEN refund_status='processed' THEN 'processed' ELSE $3 END WHERE id=$1`,
    [id, result.id, result.status === "pending" ? "requested" : result.status]);
  }
  return bookingView(await authenticatedBooking(id, token));
}
