# Urban Abode

Next.js / TypeScript hospitality website for **urbanabodebnb.com**, with PostgreSQL reservations, date-range availability, and Razorpay token payments in INR.

## Local setup

Requires Node.js 22.18+ and PostgreSQL. Use a dedicated database, not a shared production database.
TypeScript is pinned to 6.0 and ESLint to 9 because the current Next.js ESLint plugins do not support TypeScript 7 / ESLint 10.

```powershell
npm install
Copy-Item .env.example .env.local
# Fill in .env.local privately.
npm run db:setup
npm run dev
```

Visit http://localhost:3000. Without booking configuration the website works in enquiry mode: calendars and property pages are available, but no payment can be taken. The provided logo is included. All property visuals are labelled illustrations; replace them with owner-approved photos before launch.

```powershell
npm test
npm run typecheck
npm run lint
npm run build
```

## Booking configuration

Set `PROPERTY_CONFIG` to the JSON structure in `.env.example`. Supply `nightlyRate`, `tokenAmount` (fixed amount per reservation), and `maxGuests` for each property. Prices are INR inclusive of applicable taxes. No rates or capacities have been invented. A token larger than the stay total is capped at the total.

* `urban-abode`: entire 5-bedroom duplex, Himali Sahid Nagar.
* `the-nest`: six separate units, ITI More / Jyoti Nagar. The configured rate, token, and capacity apply to **one unit**. An available unit is assigned automatically for the entire date range. Different unit types/rates require an inventory extension before launch.
* `serene-villa`: entire 4-bedroom villa, Dagapur / Gyan Jyoti More.

Missing database, Razorpay credentials, webhook secret, site URL, prices, token, or guest capacity disables online bookings for that property. Invalid configuration fails explicitly. Configure settings in Vercel as well as locally; never commit `.env.local`.

## Payment and inventory behaviour

Reservations use server-priced totals and a 15-minute hold. A PostgreSQL transaction with a per-property advisory lock protects each allocation and payment confirmation. Checkout does not itself confirm a booking. The server verifies Razorpay signatures and captured payment amount, currency, and order ID. Duplicate callbacks/webhooks are idempotent.

Check-in is inclusive and check-out exclusive. A cancellation or expired hold releases inventory. Captures after a hold expires or after an unpaid hold is cancelled are flagged `refund_required`, never silently confirmed over another guest's reservation.

Guests save a private reservation URL whose token is stored hashed in the database. The browser sends it in an Authorization header for reads and in same-origin POST bodies for changes. It is kept in a URL fragment, not query parameters. Anyone with this link can cancel; never share it. Email delivery is not implemented. Confirmation and refund progress are available on the reservation page.

The cancellation cutoff is **168 hours before 00:00 IST on the check-in date**. Eligible cancellations request a full token refund. Within seven days, the token is non-refundable. The stay balance is due at the property. Do not treat a requested refund as processed.

## Make the website live

### Enquiry-only launch now

For the initial launch, **no database or Razorpay account is needed**. Sign up at https://vercel.com using GitHub, import `mainak92/urbanabode`, keep the Next.js preset and default build settings, and deploy. Leave the booking environment variables unset. Property pages, date selection, and WhatsApp enquiries will work; checkout stays unavailable.

Then add `urbanabodebnb.com` and `www.urbanabodebnb.com` in the Vercel project's Domains settings. Update only the matching GoDaddy DNS records using the exact values Vercel displays, preserve email records, choose your canonical domain, and wait for Vercel to verify DNS and issue HTTPS. Test both domain names and the WhatsApp enquiry link before announcing the site.

### Activate online reservations later

1. Use the imported GitHub project in Vercel (Next.js preset). The current repository is public: keep all credentials in Vercel environment settings, never in Git. Do not upload secrets or guest data.
2. Create a dedicated managed PostgreSQL database (for example Neon or Vercel Marketplace PostgreSQL). Set `DATABASE_URL` with the provider's recommended SSL configuration. Apply `db/schema.sql` once using `npm run db:setup` with that database's connection string; database setup is **not** performed automatically during builds.
3. Set all environment variables in Vercel. For production, use `SITE_URL=https://urbanabodebnb.com`. Keep preview deployments in enquiry mode, or give them a separate test database, Razorpay test keys, webhook, and their exact preview `SITE_URL`. Never share production inventory with previews.
4. In Razorpay, complete merchant onboarding/KYC, enable **automatic payment capture**, and start with test keys. Configure an HTTPS webhook at `https://urbanabodebnb.com/api/razorpay/webhook`, with `payment.captured`, `refund.processed`, and `refund.failed` events and a strong webhook secret matching `RAZORPAY_WEBHOOK_SECRET`.
5. Add `urbanabodebnb.com` and `www.urbanabodebnb.com` to the Vercel project. In GoDaddy DNS, use the **exact current records Vercel provides**, removing only conflicting records for those names. Keep mail/MX records unchanged. Set one canonical domain and redirect the other. Wait for DNS verification and HTTPS.
6. Test the full flow on the deployed HTTPS domain using Razorpay test mode, including concurrent reservations, all six Nest units, payment failure, duplicate webhooks, expired holds, cancellation on both sides of the cutoff, and refund failure/processing.
7. Publish real rates, token amounts, capacities, property photos, confirmed amenities, check-in/out arrangements, and approved legal policies. Verify contact details and accessibility on mobile. Switch to live Razorpay credentials only after completing a real end-to-end merchant-approved payment/refund test.

Hosting accounts, Razorpay credentials/KYC, DNS access, and real property configuration are required to activate the production site. This repository does not claim that deployment or live payments have occurred.

## Operations before taking live bookings

There is no staff dashboard or channel-manager integration. Use access-controlled database administration and the Razorpay dashboard for operational reconciliation. Direct SQL writes must respect the same property locks/availability rules; do not insert reservations manually without them. If you also accept phone or third-party bookings, add an authenticated staff inventory/blocking workflow before going live; otherwise the website cannot know about those stays.

Monitor failed webhook deliveries in Razorpay and retry them after resolving the cause. Monitor bookings with `status='refund_required'`, or `refund_status IN ('requested','failed')`. Refund late captures manually after reconciling the payment. A cancellation is committed before requesting a refund; an ambiguous provider response leaves the refund `requested` and returns an error to the guest. **Do not automatically retry**: check Razorpay for an existing refund first to prevent duplicate refunds.

Use secure hosting access, database backups, provider alerts, and a reviewed retention policy. Do not expose guest information or reservation links in logs. Pending rows are considered expired by timestamp even without a scheduler. Guest attempts are limited to five booking creations per email per hour; add provider/WAF rate limiting and bot protection before exposing payment endpoints publicly. A durable transactional database is required; local files and in-memory availability are deliberately not used.

## Validation limits

Unit tests cover date validity, Indian time boundaries, inventory overlap semantics, token pricing, cancellation cutoff, and late-payment decisions. An optional integration test starts a production Next.js server, uses a uniquely named schema in `TEST_DATABASE_URL`, and mocks only Razorpay's outbound API. It checks real PostgreSQL concurrency, server-priced totals, payment verification, duplicate webhooks, refunds, and late captures.

```powershell
npm run build
$env:TEST_DATABASE_URL = "postgresql://..."
npm test
```

Use an isolated **test** PostgreSQL instance. The suite removes only its own uniquely named schema and stops its own server. It never calls Razorpay or takes real payments. Without `TEST_DATABASE_URL`, integration tests are explicitly skipped. Real Razorpay capture/refunds and production DNS/HTTPS still require provisioned accounts and must be verified before launch.
