import Link from "next/link";
import { publicProperties } from "@/lib/config";
import { inr } from "@/lib/domain";
import { BookingForm } from "@/components/booking-form";
import { Header, Footer, HouseArt } from "@/components/site";

export const dynamic = "force-dynamic";

export default function Home() {
  const properties = publicProperties();
  return (
    <>
      <Header />
      <main>
        <section className="hero">
          <div className="hero-copy"><p className="eyebrow"><span className="gold-dot" /> YOUR HOME IN SILIGURI</p>
            <h1>A little escape.<br />A lot of <em>belonging.</em></h1>
            <p className="hero-description">Not just a place to stay. A space to slow down, come together, and feel wonderfully at home.</p>
            <div className="hero-actions"><a href="#stays" className="button">Explore our stays <span aria-hidden="true">↗</span></a>
              <span>Three distinctive stays.<br />One warm welcome.</span></div>
            <div className="hero-note"><span className="line" /><span>STAY SMART. STAY URBAN.</span></div>
          </div>
          <div className="hero-visual"><HouseArt hero />
            <div className="visual-label"><span className="gold-dot" /><span>Rooted in Siliguri<br /><strong>Designed for your kind of stay</strong></span></div>
            <span className="art-caption">An illustration of the feeling. Property photos coming soon.</span>
          </div>
        </section>
        <div className="trust-strip"><span>⌂ <strong>Spaces with character</strong></span><span>◇ <strong>Book directly with us</strong></span>
          <span>♡ <strong>A more personal welcome</strong></span><span>↗ <strong>Your gateway to North Bengal</strong></span></div>
        <section className="section stays-section" id="stays">
          <div className="section-heading"><div><p className="eyebrow">FIND YOUR KIND OF HOME</p><h2>Different spaces.<br /><em>Same thoughtful touch.</em></h2></div>
            <p>A family gathering, a solo pause, or a getaway with your favourite people. There&apos;s an Urban Abode for that.</p></div>
          <div className="property-grid">{properties.map((property, index) => (
            <article className="property-card" key={property.id}>
              <Link href={`/stays/${property.id}`} className="property-image" aria-label={`Explore ${property.name}`}>
                <HouseArt variant={property.accent} /><span className="property-badge">{property.kind}</span><span className="image-caption">ILLUSTRATION · PHOTOS COMING SOON</span></Link>
              <div className="property-card-content"><p className="property-location"><span aria-hidden="true">⌖</span> {property.area}, Siliguri</p>
                <div className="property-title"><h3><Link href={`/stays/${property.id}`}>{property.name}</Link></h3><span>0{index + 1}</span></div>
                <p>{property.label}</p><div className="property-card-bottom"><span>{property.nightlyRate ? <><strong>{inr(property.nightlyRate * 100)}</strong> / night</> : "Rates coming soon"}</span>
                  <Link href={`/stays/${property.id}`} aria-label={`View ${property.name}`} className="circle-arrow">↗</Link></div></div>
            </article>
          ))}</div>
        </section>
        <section className="booking-section section" id="book">
          <div className="section-heading"><div><p className="eyebrow">MAKE ROOM FOR A GETAWAY</p><h2>Your stay, <em>your dates.</em></h2></div>
            <p>Choose your space and select your dates. A small token reserves your stay when online booking opens.</p></div>
          <BookingForm properties={properties} />
          <p className="policy-note">Change of plans? Cancel at least 7 full days before check-in for a full refund of your token. <Link href="/policies">See the details ↗</Link></p>
        </section>
        <section className="story-section section" id="story">
          <div className="story-mark" aria-hidden="true">UA<span>More than a stay.</span></div>
          <div><p className="eyebrow">THE URBAN ABODE WAY</p><h2>Good stays begin<br />with <em>feeling at home.</em></h2>
            <p>We believe the best part of travel is finding a place where you can be yourself. Our three properties across Siliguri offer different ways to settle in, with a warm welcome at the heart of each.</p>
            <p>From a duplex for your whole group to an independent unit just for you, find your own rhythm in the gateway to North Bengal.</p>
            <a className="text-link" href="https://wa.me/917829542647" target="_blank" rel="noopener noreferrer">Let us help you find your stay ↗</a></div>
        </section>
        <section className="contact-banner"><div><p className="eyebrow">A LITTLE HELP GOES A LONG WAY</p><h2>Not sure which stay is for you?</h2><p>Tell us what you have in mind. We&apos;ll help you feel right at home.</p></div>
          <a href="tel:+917829542647" className="button light">Call +91 78295 42647 ↗</a></section>
      </main>
      <Footer />
    </>
  );
}
