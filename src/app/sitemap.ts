import type { MetadataRoute } from "next";
import { properties } from "@/lib/properties";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/policies", "/privacy", ...properties.map((property) => `/stays/${property.id}`)]
    .map((path) => ({ url: `https://urbanabodebnb.com${path}`, changeFrequency: "monthly", priority: path === "" ? 1 : 0.7 }));
}
