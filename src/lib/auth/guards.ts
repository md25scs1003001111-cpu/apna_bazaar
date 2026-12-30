import "server-only";
import { NextResponse } from "next/server";
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadAuthenticatedAccountByAuthUser } from "./provisioning";
import type { AppRole, AuthenticatedAccount } from "./types";

export interface VerifiedAuthContext {
  authUser: SupabaseAuthUser;
  account: AuthenticatedAccount | null;
}

/**
 * Authoritative server-side authentication verification.
 * Always calls `supabase.auth.getUser()` (re-validates JWT with Supabase Auth),
 * never trusts client-supplied roles, query parameters, or localStorage.
 */
export async function getVerifiedAuthContext(): Promise<VerifiedAuthContext | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const account = await loadAuthenticatedAccountByAuthUser(user);
  return { authUser: user, account };
}

export async function requireApiAuth(): Promise<
  | { ok: true; ctx: VerifiedAuthContext }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getVerifiedAuthContext();
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  return { ok: true, ctx };
}

export async function requireApiRole(allowedRoles: AppRole[]): Promise<
  | { ok: true; ctx: VerifiedAuthContext & { account: AuthenticatedAccount } }
  | { ok: false; response: NextResponse }
> {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth;

  const { account } = auth.ctx;
  if (!account) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Account profile is not provisioned yet." },
        { status: 403 }
      ),
    };
  }

  const hasRole = account.roles.some((role) => allowedRoles.includes(role));
  if (!hasRole) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: insufficient role permissions." },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    ctx: { authUser: auth.ctx.authUser, account },
  };
}

export async function requireApiAdmin() {
  return requireApiRole(["admin"]);
}
