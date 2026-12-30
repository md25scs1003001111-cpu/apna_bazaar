import { createServerClient } from "@supabase/ssr";
import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { sanitizeRedirectPath } from "@/lib/auth/validation";

/**
 * Handles Supabase Auth email confirmation, magic-link, and password-recovery callbacks.
 * - Supports both PKCE `code` exchange and template `token_hash` verification.
 * - Writes refreshed/issued session cookies directly onto the returned NextResponse
 *   so cookies persist reliably on redirect across desktop and mobile browsers.
 * - Maps expired/already-used links and cross-browser PKCE mismatches cleanly.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const upstreamErrorCode = searchParams.get("error_code");
  const upstreamError = searchParams.get("error");
  const rawNext = searchParams.get("next");

  const defaultSuccessPath =
    type === "recovery" ? "/auth/reset-password" : "/auth/customer/login";
  const nextPath = sanitizeRedirectPath(rawNext, defaultSuccessPath);

  const cleanRedirect = request.nextUrl.clone();
  cleanRedirect.searchParams.delete("token_hash");
  cleanRedirect.searchParams.delete("type");
  cleanRedirect.searchParams.delete("code");
  cleanRedirect.searchParams.delete("next");
  cleanRedirect.searchParams.delete("error");
  cleanRedirect.searchParams.delete("error_code");
  cleanRedirect.searchParams.delete("error_description");

  // Upstream Supabase error (e.g. reused or expired email confirmation link)
  if (upstreamError || upstreamErrorCode) {
    cleanRedirect.pathname = "/auth/customer/login";
    cleanRedirect.searchParams.set(
      "authError",
      upstreamErrorCode === "otp_expired" ? "link_expired" : "confirmation_failed"
    );
    return NextResponse.redirect(cleanRedirect);
  }

  // Build success response up front so Supabase SSR writes Set-Cookie directly onto it
  cleanRedirect.pathname = nextPath;
  if (
    type !== "recovery" &&
    !nextPath.startsWith("/auth/customer/register") &&
    !nextPath.startsWith("/auth/retailer/register") &&
    !nextPath.startsWith("/auth/reset-password")
  ) {
    cleanRedirect.searchParams.set("confirmed", "1");
  }

  const response = NextResponse.redirect(cleanRedirect);
  const { url, key } = getPublicSupabaseConfig();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return response;
    }

    const msg = error.message.toLowerCase();
    const errorRedirect = request.nextUrl.clone();
    errorRedirect.search = "";
    errorRedirect.pathname = "/auth/customer/login";
    if (msg.includes("code verifier") || msg.includes("pkce")) {
      errorRedirect.searchParams.set("authError", "pkce_mismatch");
    } else if (msg.includes("expired") || msg.includes("invalid") || msg.includes("already")) {
      errorRedirect.searchParams.set("authError", "link_expired");
    } else {
      errorRedirect.searchParams.set("authError", "confirmation_failed");
    }
    return NextResponse.redirect(errorRedirect);
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return response;
    }

    const errorRedirect = request.nextUrl.clone();
    errorRedirect.search = "";
    errorRedirect.pathname = "/auth/customer/login";
    errorRedirect.searchParams.set("authError", "link_expired");
    return NextResponse.redirect(errorRedirect);
  }

  const fallbackRedirect = request.nextUrl.clone();
  fallbackRedirect.search = "";
  fallbackRedirect.pathname = "/auth/customer/login";
  fallbackRedirect.searchParams.set("authError", "confirmation_failed");
  return NextResponse.redirect(fallbackRedirect);
}
