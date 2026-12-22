import { NextResponse } from "next/server";
import { authenticatedBooking, bookingView } from "@/lib/bookings";
import { apiError } from "@/lib/http";

export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    return NextResponse.json(bookingView(await authenticatedBooking(id, token)),
      { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
