import Link from "next/link";
import { Header, Footer } from "@/components/site";

export const metadata = { title: "Booking & cancellation policy" };
export default function Policies() {
  return <><Header /><main className="legal-page section"><p className="eyebrow">THE DETAILS</p><h1>Booking & cancellation</h1>
    <h2>Reserving your stay</h2><p>Bookings are in Indian rupees (INR). The displayed stay total includes applicable taxes. You pay the displayed token amount through Razorpay; the remaining balance is payable at the property. A stay is confirmed only when the payment has been captured and verified, not when checkout opens.</p>
    <p>Dates are temporarily held for 15 minutes during checkout. If payment arrives after the hold expires, your reservation is not guaranteed. We will display a refund-review status; contact us so we can reconcile the payment. Please do not pay again while a payment is being verified.</p>
    <h2>Cancellation and refunds</h2><p>Cancel at least seven full days (168 hours) before the check-in date to receive a full refund of the token amount paid online. The cutoff is calculated from 00:00 on the check-in date in India Standard Time (Asia/Kolkata).</p>
    <p>If you cancel less than seven full days before check-in, the token is non-refundable. Use your private reservation link to cancel. Eligible refunds are requested through Razorpay and returned to the original payment method. A requested refund is not a completed refund; processing time depends on the payment provider and your bank.</p>
    <h2>Your private reservation link</h2><p>After starting checkout, save the private reservation link shown on screen. Anyone with this link can view and cancel that reservation. Keep it private. If you lose it or a refund is pending or unsuccessful, call us for assistance. Email confirmations are not currently available.</p>
    <h2>Property details</h2><p>Urban Abode is a five-bedroom duplex in Himali Sahid Nagar. The Nest has six independent units near ITI More, Jyoti Nagar; one booking reserves one unit. Serene Villa is a four-bedroom villa in Dagapur, Gyan Jyoti More. Illustrations are not photographs of the actual properties.</p>
    <p>Rates, token amounts, guest limits, detailed amenities, and check-in/out arrangements are being finalised. Online booking remains disabled for a property until its rates, token amount, guest limit, and payment service are configured. Please confirm stay arrangements with us before paying.</p>
    <h2>Get in touch</h2><p>Call <a href="tel:+917829542647">+91 78295 42647</a> or <a href="https://wa.me/917829542647" target="_blank" rel="noopener noreferrer">message Urban Abode on WhatsApp</a>.</p>
    <Link className="text-link" href="/#stays">Explore our stays ↗</Link></main><Footer /></>;
}
