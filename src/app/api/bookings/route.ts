import { NextResponse } from "next/server";
import { bookingInput, reserve } from "@/lib/bookings";
import { apiError, readJson, sameOrigin } from "@/lib/http";

export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    return NextResponse.json(await reserve(bookingInput.parse(await readJson(request))),
      { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
