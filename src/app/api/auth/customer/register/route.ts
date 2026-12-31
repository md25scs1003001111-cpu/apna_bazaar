import { NextResponse } from "next/server";
import {
  getSanitizedUserAgent,
  readSafeJsonBody,
  resolveRequestIpBucket,
  setCustomerSessionCookie,
  verifySameOriginRequest,
} from "@/lib/customer-auth/http";
import {
  CustomerAuthError,
  registerCustomerWithPin,
} from "@/lib/customer-auth/service";

export async function POST(request: Request) {
  const csrfError = verifySameOriginRequest(request);
  if (csrfError) return csrfError;

  const ipRes = resolveRequestIpBucket(request);
  if (!ipRes.ok) return ipRes.response;

  const parsed = await readSafeJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { fullName, mobile, email, pin, location } = parsed.body;
  if (
    typeof fullName !== "string" ||
    typeof mobile !== "string" ||
    typeof email !== "string" ||
    typeof pin !== "string"
  ) {
    return NextResponse.json(
      { error: "Full name, mobile number, recovery email, and 6-digit PIN are required." },
      { status: 400 }
    );
  }

  try {
    const result = await registerCustomerWithPin(
      {
        fullName,
        mobile,
        email,
        pin,
        location:
          location && typeof location === "object"
            ? (location as Record<string, string | number | undefined>)
            : undefined,
      },
      {
        ipBucket: ipRes.bucket,
        userAgent: getSanitizedUserAgent(request),
      }
    );

    const response = NextResponse.json(
      {
        customerCode: result.customerCode,
        account: result.account,
        authSource: "customer_pin",
        welcomeEmailDelivery: result.welcomeEmailDelivery,
        emailDelivery: result.emailDelivery,
      },
      { status: 201 }
    );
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
      "[customer-auth/register] Unexpected error:",
      err instanceof Error ? err.name : "Error"
    );
    return NextResponse.json(
      { error: "Could not complete registration right now. Please try again." },
      { status: 500 }
    );
  }
}
