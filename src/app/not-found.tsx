import Link from "next/link";
import { Header, Footer } from "@/components/site";

export default function NotFound() {
  return <><Header /><main className="not-found"><p className="eyebrow">LET&apos;S FIND YOUR WAY HOME</p>
    <h1>This page isn&apos;t here.</h1><p>Discover a stay that is.</p><Link className="button" href="/#stays">Explore our stays ↗</Link></main><Footer /></>;
}
