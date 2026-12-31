import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import {
  getSanitizedUserAgent,
  readSafeJsonBody,
  resolveRequestIpBucket,
  setCustomerSessionCookie,
  verifySameOriginRequest,
} from "@/lib/customer-auth/http";
import {
  CustomerAuthError,
  migrateLegacySupabaseCustomerToPin,
} from "@/lib/customer-auth/service";

/**
 * One-time non-destructive migration bridge for existing verified Supabase Auth
 * customer accounts (e.g. AB-CUS-873531, AB-CUS-342597).
 * Strictly requires an active Supabase Auth session with the `customer` role.
 */
export async function POST(request: Request) {
  const csrfError = verifySameOriginRequest(request);
  if (csrfError) return csrfError;

  const auth = await requireApiRole(["customer"]);
  if (!auth.ok) return auth.response;

  const { authUser, account } = auth.ctx;
  if (!account.customer) {
    return NextResponse.json(
      { error: "No legacy customer profile found for this account." },
      { status: 404 }
    );
  }

  const ipRes = resolveRequestIpBucket(request);
  if (!ipRes.ok) return ipRes.response;

  const parsed = await readSafeJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { pin, recoveryEmail, mobile } = parsed.body;
  if (typeof pin !== "string") {
    return NextResponse.json({ error: "A 6-digit PIN is required." }, { status: 400 });
  }

  try {
    const result = await migrateLegacySupabaseCustomerToPin(
      {
        appUserId: account.appUserId,
        customerProfileId: account.customer.id,
        customerCode: account.customer.customerCode,
        supabaseEmail: authUser.email ?? null,
        supabaseEmailConfirmedAt: authUser.email_confirmed_at ?? null,
        supabasePhoneConfirmedAt: authUser.phone_confirmed_at ?? null,
        phone: account.phone,
      },
      {
        pin,
        recoveryEmail: typeof recoveryEmail === "string" ? recoveryEmail : undefined,
        mobile: typeof mobile === "string" ? mobile : undefined,
      },
      {
        ipBucket: ipRes.bucket,
        userAgent: getSanitizedUserAgent(request),
      }
    );

    const response = NextResponse.json({
      ok: true,
      customerCode: result.customerCode,
      recoveryEmailVerified: result.recoveryEmailVerified,
      emailDelivery: result.emailDelivery,
    });
    setCustomerSessionCookie(response, result.rawSessionToken, result.session);
    return response;
  } catch (err) {
    if (err instanceof CustomerAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(
      "[customer-auth/migrate-pin] Unexpected error:",
      err instanceof Error ? err.name : "Error"
    );
    return NextResponse.json(
      { error: "Could not complete account migration right now." },
      { status: 500 }
    );
  }
}
