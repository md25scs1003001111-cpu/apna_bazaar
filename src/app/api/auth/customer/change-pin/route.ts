import { NextResponse } from "next/server";
import {
  readSafeJsonBody,
  verifySameOriginRequest,
} from "@/lib/customer-auth/http";
import { requireApiCustomer } from "@/lib/customer-auth/session";
import {
  CustomerAuthError,
  changeCustomerPin,
} from "@/lib/customer-auth/service";

export async function POST(request: Request) {
  const csrfError = verifySameOriginRequest(request);
  if (csrfError) return csrfError;

  const auth = await requireApiCustomer(request);
  if (!auth.ok) return auth.response;

  const parsed = await readSafeJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { currentPin, newPin } = parsed.body;
  if (typeof currentPin !== "string" || typeof newPin !== "string") {
    return NextResponse.json(
      { error: "Current PIN and new 6-digit PIN are required." },
      { status: 400 }
    );
  }

  try {
    const result = await changeCustomerPin(auth.ctx, { currentPin, newPin });
    const response = NextResponse.json(result);
    auth.applyRenewedCookie(response);
    return response;
  } catch (err) {
    if (err instanceof CustomerAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(
      "[customer-auth/change-pin] Unexpected error:",
      err instanceof Error ? err.name : "Error"
    );
    return NextResponse.json(
      { error: "Could not change PIN right now." },
      { status: 500 }
    );
  }
}
