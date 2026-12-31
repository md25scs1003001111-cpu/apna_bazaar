import { NextResponse } from "next/server";
import { getVerifiedAuthContext } from "@/lib/auth/guards";
import {
  getSanitizedUserAgent,
  readSafeJsonBody,
  resolveRequestIpBucket,
  setCustomerSessionCookie,
  verifySameOriginRequest,
} from "@/lib/customer-auth/http";
import {
  CustomerAuthError,
  loginCustomerWithPin,
} from "@/lib/customer-auth/service";

export async function POST(request: Request) {
  const csrfError = verifySameOriginRequest(request);
  if (csrfError) return csrfError;

  const ipRes = resolveRequestIpBucket(request);
  if (!ipRes.ok) return ipRes.response;

  const parsed = await readSafeJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { customerCode, pin } = parsed.body;
  if (typeof customerCode !== "string" || typeof pin !== "string") {
    return NextResponse.json(
      { error: "Customer ID and 6-digit PIN are required." },
      { status: 400 }
    );
  }

  // Prevent cross-role confusion if browser carries an active Retailer/Admin Supabase session
  try {
    const sbCtx = await getVerifiedAuthContext();
    const sbRoles = sbCtx?.account?.roles ?? [];
    if (sbRoles.includes("retailer") || sbRoles.includes("admin")) {
      return NextResponse.json(
        {
          error:
            "You are currently signed in to a Retailer or Admin account. Please sign out first before signing in as a Customer.",
        },
        { status: 409 }
      );
    }
  } catch {
    // If Supabase Auth is unreachable, still allow isolated Customer ID + PIN login
  }

  try {
    const result = await loginCustomerWithPin(
      { customerCode, pin },
      {
        ipBucket: ipRes.bucket,
        userAgent: getSanitizedUserAgent(request),
      }
    );

    const response = NextResponse.json({
      authenticated: true,
      authSource: "customer_pin",
      account: result.account,
    });
    setCustomerSessionCookie(response, result.rawSessionToken, result.session);
    return response;
  } catch (err) {
    if (err instanceof CustomerAuthError) {
      const headers = err.retryAfterSeconds
        ? { "Retry-After": String(err.retryAfterSeconds) }
        : undefined;
      return NextResponse.json({ error: err.message }, { status: err.status, headers });
    }
    console.error(
      "[customer-auth/login] Unexpected error:",
      err instanceof Error ? err.name : "Error"
    );
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
