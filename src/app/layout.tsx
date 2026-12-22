import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://urbanabodebnb.com"),
  title: { default: "Urban Abode | Thoughtful stays in Siliguri", template: "%s | Urban Abode" },
  description: "Find your space in Siliguri. Discover Urban Abode's five-bedroom duplex, The Nest's independent units, and the four-bedroom Serene Villa.",
  openGraph: { title: "Urban Abode | Stay smart. Stay urban.", description: "Three distinctive stays. One warm welcome. Discover our homes in Siliguri.", images: ["/urban-abode-logo.png"] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
