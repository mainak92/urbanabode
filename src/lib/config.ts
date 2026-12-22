import "server-only";
import { z } from "zod";
import { BookingError } from "./domain";
import { properties, type PublicProperty } from "./properties";

const settingsSchema = z.object({
  nightlyRate: z.number().positive().max(1_000_000).multipleOf(0.01).nullable(),
  tokenAmount: z.number().min(1).max(1_000_000).multipleOf(0.01).nullable(),
  maxGuests: z.number().int().min(1).max(50).nullable(),
});
const configSchema = z.object({
  "urban-abode": settingsSchema,
  "the-nest": settingsSchema,
  "serene-villa": settingsSchema,
});

export function publicProperties(): PublicProperty[] {
  const empty = { nightlyRate: null, tokenAmount: null, maxGuests: null };
  const parsed = process.env.PROPERTY_CONFIG
    ? configSchema.safeParse(JSON.parse(process.env.PROPERTY_CONFIG))
    : { success: true as const, data: { "urban-abode": empty, "the-nest": empty, "serene-villa": empty } };
  if (!parsed.success) throw new Error("Invalid PROPERTY_CONFIG. Check all prices and guest limits.");
  const connected = Boolean(process.env.DATABASE_URL && process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET && process.env.SITE_URL);
  return properties.map((property) => {
    const settings = parsed.data[property.id];
    return { ...property, ...settings, bookable: connected && settings.nightlyRate !== null &&
      settings.tokenAmount !== null && settings.maxGuests !== null };
  });
}

export function bookableProperty(id: string) {
  const property = publicProperties().find((item) => item.id === id);
  if (!property) throw new BookingError("Property not found.", 404);
  if (!property.bookable || property.nightlyRate === null || property.tokenAmount === null || property.maxGuests === null) {
    throw new BookingError("Online booking for this property is being prepared. Please contact Urban Abode.", 503);
  }
  return { ...property, nightlyRate: property.nightlyRate, tokenAmount: property.tokenAmount, maxGuests: property.maxGuests };
}
