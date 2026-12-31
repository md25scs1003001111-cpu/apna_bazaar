import { NextResponse } from "next/server";
import {
  readSafeJsonBody,
  resolveRequestIpBucket,
  verifySameOriginRequest,
} from "@/lib/customer-auth/http";
import {
  CustomerAuthError,
  verifyCustomerEmailToken,
} from "@/lib/customer-auth/service";

export async function POST(request: Request) {
  const csrfError = verifySameOriginRequest(request);
  if (csrfError) return csrfError;

  const ipRes = resolveRequestIpBucket(request);
  if (!ipRes.ok) return ipRes.response;

  const parsed = await readSafeJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { token } = parsed.body;
  if (typeof token !== "string" || !token.trim()) {
    return NextResponse.json(
      { error: "Verification token is required." },
      { status: 400 }
    );
  }

  try {
    const result = await verifyCustomerEmailToken(token, {
      ipBucket: ipRes.bucket,
    });
    return NextResponse.json({
      ok: true,
      verified: result.verified,
      confirmationEmailDelivery: result.confirmationEmailDelivery,
      message: "Your recovery email has been verified. Forgot PIN recovery is now enabled.",
    });
  } catch (err) {
    if (err instanceof CustomerAuthError) {
      const headers = err.retryAfterSeconds
        ? { "Retry-After": String(err.retryAfterSeconds) }
        : undefined;
      return NextResponse.json({ error: err.message }, { status: err.status, headers });
    }
    console.error(
      "[customer-auth/verify-email] Unexpected error:",
      err instanceof Error ? err.name : "Error"
    );
    return NextResponse.json(
      { error: "Could not verify email right now. Please try again." },
      { status: 500 }
    );
  }
}
