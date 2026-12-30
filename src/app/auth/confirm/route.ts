import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeRedirectPath } from "@/lib/auth/validation";

/**
 * Handles Supabase Auth email confirmation, magic-link, and password-recovery callbacks.
 * Supports both PKCE `code` exchange and template `token_hash` verification.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");
  const fallback = type === "recovery" ? "/auth/reset-password" : "/auth/customer/login";
  const nextPath = sanitizeRedirectPath(rawNext, fallback);

  const redirectTo = request.nextUrl.clone();
  redirectTo.searchParams.delete("token_hash");
  redirectTo.searchParams.delete("type");
  redirectTo.searchParams.delete("code");
  redirectTo.searchParams.delete("next");

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      redirectTo.pathname = nextPath;
      return NextResponse.redirect(redirectTo);
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      redirectTo.pathname = nextPath;
      return NextResponse.redirect(redirectTo);
    }
  }

  redirectTo.pathname = "/auth/customer/login";
  redirectTo.searchParams.set("authError", "confirmation_failed");
  return NextResponse.redirect(redirectTo);
}
