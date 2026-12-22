import { Header, Footer } from "@/components/site";
import { Reservation } from "@/components/reservation";

export const metadata = { title: "Your reservation", robots: { index: false, follow: false } };
export default async function ReservationPage({ params }: { params: Promise<{ id: string }> }) {
  return <><Header /><main className="section"><Reservation id={(await params).id} /></main><Footer /></>;
}
