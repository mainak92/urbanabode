import { NextResponse } from "next/server";
import { accessInput, cancelReservation } from "@/lib/bookings";
import { apiError, readJson, sameOrigin } from "@/lib/http";

export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    sameOrigin(request);
    const { token } = accessInput.parse(await readJson(request));
    return NextResponse.json(await cancelReservation((await context.params).id, token),
      { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiError(error); }
}
