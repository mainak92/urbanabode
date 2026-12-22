import { Header, Footer } from "@/components/site";

export const metadata = { title: "Privacy notice" };
export default function Privacy() {
  return <><Header /><main className="legal-page section"><p className="eyebrow">YOUR INFORMATION</p><h1>Privacy notice</h1>
    <p>Urban Abode uses your name, email, phone number, stay dates, guest count, and reservation/payment references to manage your booking, contact you about your stay, prevent conflicting bookings, and process cancellations and refunds.</p>
    <h2>Payments and service providers</h2><p>Payment details are entered directly in Razorpay checkout. We do not store your card number, UPI credentials, or banking passwords. Razorpay processes payments under its own privacy terms. Our hosting and database providers process the information needed to operate the website.</p>
    <h2>Private links</h2><p>Reservations are protected by a private, unguessable link. Keep your reservation link confidential because it grants access to view and cancel your booking. We do not use advertising trackers. Razorpay may use technologies needed for secure payment checkout. WhatsApp is an external service governed by its own terms.</p>
    <h2>Retention and your requests</h2><p>Booking records are retained as needed to fulfil your stay, resolve payment disputes, and meet applicable legal and accounting obligations. Contact us to request access, correction, or deletion of your personal information, subject to those obligations.</p>
    <h2>Contact</h2><p>Urban Abode, Siliguri, West Bengal, India. Call <a href="tel:+917829542647">+91 78295 42647</a> for booking or privacy questions.</p>
  </main><Footer /></>;
}
