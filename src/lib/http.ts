import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { BookingError } from "./domain";

export function sameOrigin(request: Request) {
  const site = process.env.SITE_URL;
  if (!site) throw new BookingError("Online booking is not yet configured.", 503);
  if (request.headers.get("origin") !== new URL(site).origin) throw new BookingError("This request is not allowed.", 403);
}

export async function readJson(request: Request): Promise<unknown> {
  const body = await request.text();
  if (body.length > 8_192) throw new BookingError("Request is too large.", 413);
  try {
    return JSON.parse(body);
  } catch {
    throw new BookingError("Invalid request format.");
  }
}

export function apiError(error: unknown) {
  if (error instanceof BookingError) {
    console.warn("Booking request rejected:", error.status, error.message);
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    console.warn("Booking request validation failed");
    return NextResponse.json({ error: "Please check the details you entered." }, { status: 400 });
  }
  console.error("Booking service error:", error instanceof Error ? error.message : "Unknown error");
  return NextResponse.json({ error: "The booking service is temporarily unavailable. Please contact Urban Abode." }, { status: 503 });
}
