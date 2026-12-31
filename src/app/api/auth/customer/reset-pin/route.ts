import { NextResponse } from "next/server";
import {
  clearCustomerSessionCookie,
  readSafeJsonBody,
  resolveRequestIpBucket,
  verifySameOriginRequest,
} from "@/lib/customer-auth/http";
import {
  CustomerAuthError,
  resetCustomerPinWithToken,
} from "@/lib/customer-auth/service";

export async function POST(request: Request) {
  const csrfError = verifySameOriginRequest(request);
  if (csrfError) return csrfError;

  const ipRes = resolveRequestIpBucket(request);
  if (!ipRes.ok) return ipRes.response;

  const parsed = await readSafeJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { token, newPin } = parsed.body;
  if (typeof token !== "string" || typeof newPin !== "string") {
    return NextResponse.json(
      { error: "Reset token and new 6-digit PIN are required." },
      { status: 400 }
    );
  }

  try {
    const result = await resetCustomerPinWithToken(token, newPin, {
      ipBucket: ipRes.bucket,
    });
    const response = NextResponse.json(result);
    clearCustomerSessionCookie(response);
    return response;
  } catch (err) {
    if (err instanceof CustomerAuthError) {
      const headers = err.retryAfterSeconds
        ? { "Retry-After": String(err.retryAfterSeconds) }
        : undefined;
      return NextResponse.json({ error: err.message }, { status: err.status, headers });
    }
    console.error(
      "[customer-auth/reset-pin] Unexpected error:",
      err instanceof Error ? err.name : "Error"
    );
    return NextResponse.json(
      { error: "Could not reset PIN right now. Please try again." },
      { status: 500 }
    );
  }
}
