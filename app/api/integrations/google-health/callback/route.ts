import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireUserId } from "@/lib/api/auth";
import { HealthApiError, exchangeCodeForTokens, saveConnection, syncGoogleHealth, verifyAccountLinked } from "@/lib/google-health";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const settingsUrl = new URL("/settings", request.nextUrl.origin);

  try {
    const userId = await requireUserId();

    const error = request.nextUrl.searchParams.get("error");
    if (error) {
      settingsUrl.searchParams.set("google_health_error", error);
      return NextResponse.redirect(settingsUrl);
    }

    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");
    const expectedState = request.cookies.get("google_health_oauth_state")?.value;
    if (!code || !state || !expectedState || state !== expectedState) {
      settingsUrl.searchParams.set("google_health_error", "invalid_state");
      return NextResponse.redirect(settingsUrl);
    }

    const redirectUri = `${request.nextUrl.origin}/api/integrations/google-health/callback`;
    const tokens = await exchangeCodeForTokens(code, redirectUri);

    // A Google account with no Google Health (Fitbit) profile gets ACCOUNT_NOT_LINKED here; don't mark it connected.
    try {
      await verifyAccountLinked(tokens.access_token);
    } catch (err) {
      if (err instanceof HealthApiError) {
        settingsUrl.searchParams.set("google_health_error", err.code);
        return NextResponse.redirect(settingsUrl);
      }
      throw err;
    }

    await saveConnection(userId, tokens);
    // First sync right away so the page has data on the next visit. A failure here is not fatal: the daily cron retries.
    try {
      await syncGoogleHealth(userId, 30);
    } catch (err) {
      console.error("Initial Google Health sync failed:", err);
    }

    settingsUrl.searchParams.set("google_health_connected", "1");
    const response = NextResponse.redirect(settingsUrl);
    response.cookies.delete("google_health_oauth_state");
    return response;
  } catch (error) {
    console.error("Google Health connect failed:", error);
    settingsUrl.searchParams.set("google_health_error", "connect_failed");
    return NextResponse.redirect(settingsUrl);
  }
}
