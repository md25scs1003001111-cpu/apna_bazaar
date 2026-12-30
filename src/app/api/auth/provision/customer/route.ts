import { NextResponse, type NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/auth/guards";
import {
  AuthProvisioningError,
  provisionCustomerAccount,
} from "@/lib/auth/provisioning";
import type { ProvisionCustomerInput } from "@/lib/auth/types";
import { isValidPinCode, normalizeIndianPhoneE164 } from "@/lib/auth/validation";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  let body: Partial<ProvisionCustomerInput>;
  try {
    body = (await request.json()) as Partial<ProvisionCustomerInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  if (fullName.length < 2) {
    return NextResponse.json(
      { error: "Full name must be at least 2 characters." },
      { status: 400 }
    );
  }

  let normalizedPhone: string | undefined;
  if (typeof body.phone === "string" && body.phone.trim()) {
    const parsed = normalizeIndianPhoneE164(body.phone);
    if (!parsed) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }
    normalizedPhone = parsed;
  }

  if (body.address && !isValidPinCode(body.address.pinCode ?? "")) {
    return NextResponse.json(
      { error: "Enter a valid 6-digit Indian PIN code." },
      { status: 400 }
    );
  }

  try {
    const account = await provisionCustomerAccount(auth.ctx.authUser, {
      fullName,
      phone: normalizedPhone,
      address: body.address,
      location: body.location,
    });
    return NextResponse.json({ account }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthProvisioningError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to provision customer profile." },
      { status: 500 }
    );
  }
}
