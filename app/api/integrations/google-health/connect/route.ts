import crypto from "crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireUserId } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/response";
import { buildAuthUrl, isGoogleHealthConfigured } from "@/lib/google-health";

export async function GET(request: NextRequest) {
  try {
    await requireUserId();

    if (!isGoogleHealthConfigured()) {
      return NextResponse.json({ error: "Google sign-in is not configured on this server." }, { status: 503 });
    }

    const state = crypto.randomBytes(24).toString("hex");
    const redirectUri = `${request.nextUrl.origin}/api/integrations/google-health/callback`;
    const response = NextResponse.redirect(buildAuthUrl(redirectUri, state));
    response.cookies.set("google_health_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
