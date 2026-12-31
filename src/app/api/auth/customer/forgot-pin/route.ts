import { NextResponse } from "next/server";
import {
  readSafeJsonBody,
  resolveRequestIpBucket,
  verifySameOriginRequest,
} from "@/lib/customer-auth/http";
import {
  CustomerAuthError,
  requestCustomerPinReset,
} from "@/lib/customer-auth/service";

export async function POST(request: Request) {
  const csrfError = verifySameOriginRequest(request);
  if (csrfError) return csrfError;

  const ipRes = resolveRequestIpBucket(request);
  if (!ipRes.ok) return ipRes.response;

  const parsed = await readSafeJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { customerCode } = parsed.body;
  if (typeof customerCode !== "string" || !customerCode.trim()) {
    return NextResponse.json(
      { error: "Enter your Customer ID (e.g. AB-CUS-873532)." },
      { status: 400 }
    );
  }

  try {
    const result = await requestCustomerPinReset(customerCode, {
      ipBucket: ipRes.bucket,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof CustomerAuthError) {
      const headers = err.retryAfterSeconds
        ? { "Retry-After": String(err.retryAfterSeconds) }
        : undefined;
      return NextResponse.json({ error: err.message }, { status: err.status, headers });
    }
    console.error(
      "[customer-auth/forgot-pin] Unexpected error:",
      err instanceof Error ? err.name : "Error"
    );
    return NextResponse.json(
      { error: "Could not process your request right now." },
      { status: 500 }
    );
  }
}
