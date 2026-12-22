import { notFound } from "next/navigation";
import Link from "next/link";
import { publicProperties } from "@/lib/config";
import { Header, Footer, HouseArt } from "@/components/site";
import { BookingForm } from "@/components/booking-form";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = publicProperties().find((item) => item.id === id);
  return { title: property?.name ?? "Stay not found" };
}
export default async function Stay({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const properties = publicProperties();
  const property = properties.find((item) => item.id === id);
  if (!property) notFound();
  return <><Header /><main className="stay-page section"><Link className="text-link" href="/#stays">← All our stays</Link>
    <div className="stay-intro"><div><p className="eyebrow">{property.area.toUpperCase()} · SILIGURI</p>
      <h1>{property.name}</h1><p className="stay-label">{property.label}</p><p>{property.description}</p>
      <div className="highlight-list">{property.highlights.map((item) => <span key={item}>{item}</span>)}</div>
      <p>{property.id === "the-nest" ? "Your reservation is for one independent unit. An available unit is assigned automatically; contact us for multiple units."
        : "Your reservation is for the entire property."}</p>
      <p className="fine-print">Detailed amenities, guest limits, property photographs, and check-in instructions will be published before online reservations open.</p></div>
      <div className="stay-art"><HouseArt variant={property.accent} /><span className="image-caption">ILLUSTRATION · NOT A PROPERTY PHOTOGRAPH</span></div></div>
    <div id="book"><p className="eyebrow">PLAN YOUR STAY</p><h2>Make yourself <em>at home.</em></h2><BookingForm properties={properties} initialId={id} /></div>
  </main><Footer /></>;
}
