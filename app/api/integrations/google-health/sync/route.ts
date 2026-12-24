import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/response";
import { HealthApiError, syncGoogleHealth } from "@/lib/google-health";

export const maxDuration = 60;

export async function POST() {
  try {
    const userId = await requireUserId();
    const result = await syncGoogleHealth(userId);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof HealthApiError) return NextResponse.json({ error: error.code }, { status: 409 });
    return handleApiError(error);
  }
}
