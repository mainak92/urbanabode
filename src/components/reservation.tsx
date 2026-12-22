"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { inr } from "@/lib/domain";

type ReservationData = {
  id: string; property: string; unit: string; checkIn: string; checkOut: string; guests: number;
  name: string; total: number; tokenAmount: number; balance: number; status: string;
  expiresAt: string; refundStatus: string | null; refundEligible: boolean; paid: boolean;
};
const statuses: Record<string, { title: string; message: string }> = {
  pending: { title: "Your reservation is on hold", message: "Your payment has not been verified yet. Refresh to check its status. Do not pay again if money has been debited." },
  confirmed: { title: "You’re coming to Urban Abode!", message: "Your token payment is verified and your stay is confirmed. We look forward to welcoming you." },
  expired: { title: "Your checkout hold has expired", message: "These dates are no longer reserved for you. If money was debited, contact us before making another booking." },
  cancelled: { title: "Your reservation is cancelled", message: "Your dates have been released. See your refund status below." },
  refund_required: { title: "Your payment needs a refund review", message: "Your payment arrived after the reservation could be confirmed. Your stay is not confirmed. Call Urban Abode to arrange a refund; do not pay again." },
};

function subscribeToHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}
function readToken() {
  return new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
}

export function Reservation({ id }: { id: string }) {
  const token = useSyncExternalStore(subscribeToHash, readToken, () => "");
  const [data, setData] = useState<ReservationData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    fetch(`/api/bookings/${id}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        setData(result);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Could not load your reservation.");
      });
    return () => controller.abort();
  }, [id, token]);

  async function refresh() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/bookings/${id}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setData(result);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not load your reservation."); }
    finally { setBusy(false); }
  }

  async function cancel() {
    setBusy(true); setError(""); setConfirmCancel(false);
    try {
      const response = await fetch(`/api/bookings/${id}/cancel`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(`${result.error} Refresh your reservation to see whether cancellation was recorded. Do not repeat a refund request; contact us if it is pending.`);
      }
      setData(result);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Cancellation could not be completed. Please contact us."); }
    finally { setBusy(false); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); }
    catch { setError("Could not copy the link. Please save it from your browser address bar."); }
  }

  const status = data ? statuses[data.status] : null;
  return <div className="reservation-panel">
    <p className="eyebrow">YOUR PRIVATE RESERVATION</p><h1>{status?.title ?? "Your stay details"}</h1>
    {status && <p>{status.message}</p>}
    {!token && <p className="error-message" role="alert">This reservation requires its private link. Please contact Urban Abode if you have lost it.</p>}
    {token && !data && !error && <p role="status">Loading your reservation…</p>}
    {data && <><div className="reservation-details">
      <div><span>STAY</span><strong>{data.property}</strong><small>{data.unit.replace("-", " ")}</small></div>
      <div><span>CHECK-IN</span><strong>{data.checkIn}</strong></div><div><span>CHECK-OUT</span><strong>{data.checkOut}</strong></div>
      <div><span>GUESTS</span><strong>{data.guests} · {data.name}</strong></div>
      <div><span>STAY TOTAL</span><strong>{inr(data.total)}</strong></div><div><span>TOKEN {data.paid ? "PAID" : "DUE"}</span><strong>{inr(data.tokenAmount)}</strong></div>
      <div><span>{data.status === "confirmed" ? "BALANCE AT PROPERTY" : "UNPAID STAY BALANCE"}</span><strong>{inr(data.balance)}</strong></div>
      <div><span>STATUS</span><strong className="status-pill">{data.status.replace("_", " ")}</strong></div></div>
      {data.status === "pending" && <p>Checkout hold expires: {new Date(data.expiresAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST.</p>}
      {data.status === "cancelled" && <p className="notice">{data.refundStatus === "processed" ? "Your token refund has been processed by Razorpay. Your bank may take additional time to credit it."
        : data.refundStatus === "requested" ? "Your token refund is requested, not yet complete. Contact us if it remains pending."
          : data.refundStatus === "failed" ? "Your refund failed. Please call Urban Abode for assistance."
            : data.paid ? "The token is non-refundable because cancellation was within seven days of check-in." : "No captured token payment is recorded."}</p>}
      <p className="fine-print">Reference: {data.id}. Save your private link; email confirmations are not available. Do not share the link.</p>
      <div className="reservation-actions"><button className="button" type="button" onClick={refresh} disabled={busy}>Refresh status</button>
        <button className="button outline" type="button" onClick={copy}>{copied ? "Link copied" : "Copy private link"}</button>
        {!["cancelled", "refund_required"].includes(data.status) && <button className="text-link danger" type="button"
          onClick={() => setConfirmCancel(true)} disabled={busy}>Cancel reservation</button>}</div>
      {confirmCancel && <div className="cancel-confirm" role="region" aria-label="Confirm cancellation">
        <h3>Cancel this reservation?</h3><p>{data.paid ? data.refundEligible
          ? "Your full token payment is eligible for a refund to the original payment method."
          : "Your token is non-refundable because less than seven full days remain before check-in." : "Your unpaid hold will be released."}</p>
        <button type="button" className="button" onClick={cancel} disabled={busy}>Yes, cancel my stay</button>
        <button type="button" className="button outline" onClick={() => setConfirmCancel(false)}>Keep my reservation</button></div>}
    </>}
    {error && <p className="error-message" role="alert">{error}</p>}
    <p>Need help? Call <a href="tel:+917829542647">+91 78295 42647</a>.</p>
  </div>;
}
