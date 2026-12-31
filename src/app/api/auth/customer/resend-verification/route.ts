import { NextResponse } from "next/server";
import {
  resolveRequestIpBucket,
  verifySameOriginRequest,
} from "@/lib/customer-auth/http";
import { requireApiCustomer } from "@/lib/customer-auth/session";
import {
  CustomerAuthError,
  resendCustomerEmailVerification,
} from "@/lib/customer-auth/service";

export async function POST(request: Request) {
  const csrfError = verifySameOriginRequest(request);
  if (csrfError) return csrfError;

  const auth = await requireApiCustomer(request);
  if (!auth.ok) return auth.response;

  const ipRes = resolveRequestIpBucket(request);
  if (!ipRes.ok) return ipRes.response;

  try {
    const result = await resendCustomerEmailVerification(auth.ctx, {
      ipBucket: ipRes.bucket,
    });
    const response = NextResponse.json({
      ok: true,
      alreadyVerified: result.alreadyVerified,
      emailDelivery: result.emailDelivery,
    });
    auth.applyRenewedCookie(response);
    return response;
  } catch (err) {
    if (err instanceof CustomerAuthError) {
      const headers = err.retryAfterSeconds
        ? { "Retry-After": String(err.retryAfterSeconds) }
        : undefined;
      return NextResponse.json({ error: err.message }, { status: err.status, headers });
    }
    console.error(
      "[customer-auth/resend-verification] Unexpected error:",
      err instanceof Error ? err.name : "Error"
    );
    return NextResponse.json(
      { error: "Could not prepare a verification link right now." },
      { status: 500 }
    );
  }
}
