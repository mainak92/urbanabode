"use client";

import { useEffect, useState, type FormEvent } from "react";
import Script from "next/script";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { indiaToday, inr, quote, stayNights } from "@/lib/domain";
import type { PublicProperty } from "@/lib/properties";
import { Calendar } from "./calendar";

type CheckoutResult = { razorpay_payment_id: string; razorpay_signature: string };
type CheckoutOptions = {
  key: string; amount: number; currency: string; name: string; description: string; order_id: string;
  prefill: { name: string; email: string; contact: string }; theme: { color: string };
  handler: (result: CheckoutResult) => Promise<void>; modal: { ondismiss: () => void };
};
declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => { open: () => void; on: (event: string, callback: () => void) => void };
  }
}
type Order = { id: string; token: string; keyId: string; orderId: string; amount: number; total: number; expiresAt: string };

async function responseJson<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "The request could not be completed.");
  return data as T;
}

export function BookingForm({ properties, initialId }: { properties: PublicProperty[]; initialId?: string }) {
  const router = useRouter();
  const [propertyId, setPropertyId] = useState(initialId ?? properties[0].id);
  const property = properties.find((item) => item.id === propertyId)!;
  const [month, setMonth] = useState(`${indiaToday().slice(0, 7)}-01`);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [guests, setGuests] = useState(1);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [availabilityState, setAvailabilityState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentReady, setPaymentReady] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!property.bookable) return;
    const controller = new AbortController();
    const date = new Date(`${month}T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + 2);
    fetch(`/api/availability?propertyId=${property.id}&from=${month < indiaToday() ? indiaToday() : month}&to=${date.toISOString().slice(0, 10)}`,
      { signal: controller.signal, cache: "no-store" })
      .then(responseJson<{ blockedDates: string[] }>)
      .then((data) => { setBlocked(data.blockedDates); setAvailabilityState("ready"); })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        setError(failure instanceof Error ? failure.message : "Could not check availability.");
        setAvailabilityState("error");
      });
    return () => controller.abort();
  }, [property.id, property.bookable, month]);

  const changeMonth = (value: string) => {
    setMonth(value); setAvailabilityState("loading"); setBlocked([]); setStart(""); setEnd(""); setError("");
  };
  const selectDate = (value: string) => {
    setError("");
    if (!start || end || value <= start) { setStart(value); setEnd(""); return; }
    if (blocked.some((day) => day >= start && day < value)) {
      setError("Your stay includes an unavailable night. Please choose another date range."); return;
    }
    try { stayNights(start, value); setEnd(value); } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Please choose valid dates.");
    }
  };
  const nights = start && end ? stayNights(start, end) : 0;
  const pricing = nights && property.nightlyRate && property.tokenAmount
    ? quote(nights, property.nightlyRate, property.tokenAmount) : null;
  const managementUrl = order ? `/reservation/${order.id}#token=${order.token}` : "";
  const enquiry = `Hello Urban Abode! I am interested in ${property.name}${start && end ? ` from ${start} to ${end}` : ""} for ${guests} guest(s). Please share availability and rates.`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!start || !end) { setError("Select your check-in and check-out dates."); return; }
    if (!window.Razorpay || !paymentReady) { setError("Payment checkout is not ready. Please reload or contact us."); return; }
    if (order) { setError("You already have a reservation in progress. Open your private link below."); return; }
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name"));
    const email = String(form.get("email"));
    const phone = String(form.get("phone"));
    setBusy(true); setError("");
    try {
      const booking = await responseJson<Order>(await fetch("/api/bookings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, checkIn: start, checkOut: end, guests, name, email, phone, acceptedPolicy: form.get("policy") === "on" }),
      }));
      setOrder(booking);
      const url = `/reservation/${booking.id}#token=${booking.token}`;
      const checkout = new window.Razorpay({
        key: booking.keyId, amount: booking.amount, currency: "INR", name: "Urban Abode",
        description: `${property.name} · Reservation token`, order_id: booking.orderId,
        prefill: { name, email, contact: phone }, theme: { color: "#af8544" },
        handler: async (result) => {
          try {
            await responseJson(await fetch(`/api/bookings/${booking.id}/verify`, {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token: booking.token, paymentId: result.razorpay_payment_id, signature: result.razorpay_signature }),
            }));
            router.push(url);
          } catch (failure) {
            setBusy(false);
            setError(`${failure instanceof Error ? failure.message : "Payment confirmation is pending."} Do not pay again. Open your reservation link below.`);
          }
        },
        modal: { ondismiss: () => { setBusy(false); setError("Checkout closed. Your hold will expire after 15 minutes. Open your reservation link to check payment or cancel the hold."); } },
      });
      checkout.on("payment.failed", () => {
        setBusy(false); setError("Payment was unsuccessful. Check your private reservation link before making another booking.");
      });
      checkout.open();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not start your reservation.");
      setBusy(false);
    }
  }

  return (
    <form className="booking-form" onSubmit={submit}>
      {property.bookable && <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive"
        onReady={() => setPaymentReady(true)} onError={() => setError("Razorpay checkout could not load. Please reload or contact us.")} />}
      <div className="booking-fields">
        <label>Your stay<select value={propertyId} disabled={busy || Boolean(order)} onChange={(event) => {
          setPropertyId(event.target.value); setGuests(1); setStart(""); setEnd(""); setBlocked([]);
          setAvailabilityState("loading"); setError("");
        }}>{properties.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.area}</option>)}</select></label>
        <label>Guests<input type="number" min={1} max={property.maxGuests ?? 50} value={guests} disabled={busy || Boolean(order)}
          onChange={(event) => setGuests(Number(event.target.value))} required /></label>
        <div className="date-summary"><span>CHECK-IN</span><strong>{start || "Select date"}</strong></div>
        <div className="date-summary"><span>CHECK-OUT</span><strong>{end || "Select date"}</strong></div>
      </div>
      <Calendar month={month} onMonth={changeMonth} start={start} end={end} onSelect={selectDate}
        blocked={blocked} loading={busy || Boolean(order) || (property.bookable && availabilityState !== "ready")} />
      {!property.bookable ? (
        <div className="booking-bottom"><div><strong>Your next chapter starts here.</strong>
          <p>Online reservations are being prepared. Contact us for current rates, guest limits, and availability.</p></div>
          <a className="button" href={`https://wa.me/917829542647?text=${encodeURIComponent(enquiry)}`} target="_blank" rel="noopener noreferrer">Enquire on WhatsApp ↗</a></div>
      ) : (
        <>
          <div className="guest-fields"><label>Your name<input name="name" autoComplete="name" minLength={2} maxLength={100} required /></label>
            <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
            <label>Phone number<input name="phone" type="tel" autoComplete="tel" pattern="[+0-9 ()-]{10,20}" required /></label></div>
          <label className="checkbox-label"><input name="policy" type="checkbox" required />I accept the <Link href="/policies">booking and cancellation policy</Link> and <Link href="/privacy">privacy notice</Link>.</label>
          <div className="booking-bottom"><div>{pricing ? <><strong>{inr(pricing.tokenPaise)} token payment</strong>
            <p>{nights} nights · {inr(pricing.totalPaise)} total · {inr(pricing.balancePaise)} payable at the property. Taxes included.</p></>
            : <><strong>Choose your dates to see the total</strong><p>{property.nightlyRate ? inr(property.nightlyRate * 100) : ""} per night · INR · taxes included</p></>}</div>
            <button className="button" disabled={busy || Boolean(order) || !paymentReady || availabilityState !== "ready" || !pricing} type="submit">
              {busy ? "Processing…" : "Reserve with Razorpay ↗"}</button></div>
          <p className="fine-print">Your stay is confirmed only after payment verification. Dates are held for 15 minutes during checkout.</p>
        </>
      )}
      {error && <p className="error-message" role="alert">{error}</p>}
      {order && <p className="reservation-link"><Link href={managementUrl}>Open & save your private reservation link ↗</Link> · Do not share this link.</p>}
    </form>
  );
}
