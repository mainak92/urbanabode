import { NextResponse } from "next/server";
import { availability } from "@/lib/bookings";
import { apiError } from "@/lib/http";

export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    return NextResponse.json(await availability(params.get("propertyId") ?? "", params.get("from") ?? "", params.get("to") ?? ""),
      { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
