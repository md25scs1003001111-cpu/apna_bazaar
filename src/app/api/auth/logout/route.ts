import { NextResponse } from "next/server";
import {
  clearCustomerSessionCookie,
  readCustomerSessionCookieFromRequest,
  verifySameOriginRequest,
} from "@/lib/customer-auth/http";
import { revokeCustomerSessionByToken } from "@/lib/customer-auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function POST(request: Request) {
  const csrfError = verifySameOriginRequest(request);
  if (csrfError) return csrfError;

  const rawCustomerToken = readCustomerSessionCookieFromRequest(request);
  if (rawCustomerToken) {
    await revokeCustomerSessionByToken(rawCustomerToken, "logout");
  }

  let supabaseSignOutError = false;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error && !rawCustomerToken) {
        supabaseSignOutError = true;
      }
    } catch {
      if (!rawCustomerToken) {
        supabaseSignOutError = true;
      }
    }
  }

  if (supabaseSignOutError) {
    const errRes = NextResponse.json(
      { error: "Unable to sign out right now." },
      { status: 500 }
    );
    clearCustomerSessionCookie(errRes);
    return errRes;
  }

  const response = NextResponse.json({ ok: true });
  clearCustomerSessionCookie(response);
  return response;
}
