export const DAY_MS = 86_400_000;
export const HOLD_MINUTES = 15;

export class BookingError extends Error {
  public status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
    this.name = "BookingError";
  }
}

export function indiaToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

export function dateNumber(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BookingError("Choose a valid calendar date.");
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    throw new BookingError("Choose a valid calendar date.");
  }
  return timestamp;
}

export function addDays(value: string, days: number): string {
  return new Date(dateNumber(value) + days * DAY_MS).toISOString().slice(0, 10);
}

export function stayNights(checkIn: string, checkOut: string, today = indiaToday()): number {
  const nights = (dateNumber(checkOut) - dateNumber(checkIn)) / DAY_MS;
  if (checkIn < today) throw new BookingError("Check-in cannot be in the past.");
  if (checkIn > addDays(today, 365)) throw new BookingError("Bookings open up to one year ahead.");
  if (nights < 1 || nights > 30) throw new BookingError("Choose a stay between 1 and 30 nights.");
  return nights;
}

export function eligibleForRefund(checkIn: string, now = new Date()): boolean {
  // Check-in is treated as 00:00 IST; seven full 24-hour days must remain.
  return dateNumber(checkIn) - 330 * 60_000 - now.getTime() >= 7 * DAY_MS;
}

export function quote(nights: number, nightlyRate: number, tokenAmount: number) {
  const totalPaise = Math.round(nightlyRate * 100) * nights;
  const tokenPaise = Math.min(Math.round(tokenAmount * 100), totalPaise);
  if (!Number.isSafeInteger(totalPaise) || tokenPaise < 100) {
    throw new BookingError("Property pricing is not configured correctly.", 503);
  }
  return { totalPaise, tokenPaise, balancePaise: totalPaise - tokenPaise };
}

export function intervalsOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart < bEnd && aEnd > bStart;
}

export function paymentDisposition(
  status: string, expiresAt: Date, now: Date, inventoryTaken: boolean,
): "confirmed" | "refund_required" | "unchanged" {
  if (status === "confirmed" || status === "refund_required" || status === "cancelled") return "unchanged";
  if (status !== "pending" || expiresAt <= now || inventoryTaken) return "refund_required";
  return "confirmed";
}

export function inr(paise: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })
    .format(paise / 100);
}
