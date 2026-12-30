import "server-only";
import { NextResponse } from "next/server";
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadAuthenticatedAccountByAuthUser } from "./provisioning";
import { isUpstreamAuthNetworkError } from "./validation";
import type { AppRole, AuthenticatedAccount } from "./types";

export interface VerifiedAuthContext {
  authUser: SupabaseAuthUser;
  account: AuthenticatedAccount | null;
}

export class AuthServiceUnavailableError extends Error {
  status = 503;

  constructor(message = "Authentication service is temporarily unreachable. Please try again.") {
    super(message);
    this.name = "AuthServiceUnavailableError";
  }
}

/**
 * Authoritative server-side authentication verification.
 * Always calls `supabase.auth.getUser()` (re-validates JWT with Supabase Auth),
 * never trusts client-supplied roles, query parameters, or localStorage.
 * Throws `AuthServiceUnavailableError` on upstream network/DNS failures so callers
 * return HTTP 503 instead of misreporting a server connectivity outage as HTTP 401.
 */
export async function getVerifiedAuthContext(): Promise<VerifiedAuthContext | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    if (isUpstreamAuthNetworkError(error)) {
      throw new AuthServiceUnavailableError();
    }
    return null;
  }

  if (!user) {
    return null;
  }

  const account = await loadAuthenticatedAccountByAuthUser(user);
  return { authUser: user, account };
}

export async function requireApiAuth(): Promise<
  | { ok: true; ctx: VerifiedAuthContext }
  | { ok: false; response: NextResponse }
> {
  let ctx: VerifiedAuthContext | null;
  try {
    ctx = await getVerifiedAuthContext();
  } catch (err) {
    if (err instanceof AuthServiceUnavailableError) {
      return {
        ok: false,
        response: NextResponse.json({ error: err.message }, { status: 503 }),
      };
    }
    throw err;
  }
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
