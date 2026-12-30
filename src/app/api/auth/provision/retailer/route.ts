import { NextResponse, type NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/auth/guards";
import {
  AuthProvisioningError,
  provisionRetailerAccount,
} from "@/lib/auth/provisioning";
import type { ProvisionRetailerInput } from "@/lib/auth/types";
import {
  isValidEmail,
  isValidGstin,
  isValidPinCode,
  normalizeIndianPhoneE164,
} from "@/lib/auth/validation";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  let body: Partial<ProvisionRetailerInput>;
  try {
    body = (await request.json()) as Partial<ProvisionRetailerInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const ownerName = typeof body.ownerName === "string" ? body.ownerName.trim() : "";
  const shopName = typeof body.shopName === "string" ? body.shopName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const mobile = typeof body.mobile === "string" ? body.mobile.trim() : "";

  if (ownerName.length < 2) {
    return NextResponse.json({ error: "Owner name is required." }, { status: 400 });
  }
  if (!normalizeIndianPhoneE164(mobile)) {
    return NextResponse.json(
      { error: "Enter a valid 10-digit Indian mobile number." },
      { status: 400 }
    );
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (shopName.length < 2) {
    return NextResponse.json({ error: "Shop name is required." }, { status: 400 });
  }
  if (!body.address || !isValidPinCode(body.address.pinCode ?? "")) {
    return NextResponse.json(
      { error: "Complete shop address with a valid 6-digit PIN code." },
      { status: 400 }
    );
  }
  if (body.gstin?.trim() && !isValidGstin(body.gstin)) {
    return NextResponse.json(
      { error: "GSTIN format appears invalid." },
      { status: 400 }
    );
  }

  try {
    const account = await provisionRetailerAccount(auth.ctx.authUser, {
      ownerName,
      mobile,
      email,
      alternatePhone: body.alternatePhone,
      shopName,
      shopDescription: body.shopDescription || "Neighbourhood kirana store",
      shopTypes:
        Array.isArray(body.shopTypes) && body.shopTypes.length > 0
          ? body.shopTypes
          : ["Grocery / Kirana Store"],
      establishedYear: body.establishedYear,
      contactPhone: body.contactPhone || mobile,
      contactEmail: body.contactEmail,
      address: body.address,
      coordinates: body.coordinates ?? { lat: 12.9784, lng: 77.6408 },
      gstin: body.gstin,
      businessRegNumber: body.businessRegNumber,
      pan: body.pan,
      fssaiNumber: body.fssaiNumber,
      businessType: body.businessType ?? "SOLE_PROPRIETORSHIP",
      operatingHoursLabel: body.operatingHoursLabel || "7:30 AM – 9:30 PM",
      weeklyClosingDay: body.weeklyClosingDay,
      inStorePickup: Boolean(body.inStorePickup ?? true),
      homeDelivery: Boolean(body.homeDelivery ?? false),
      sameDayDelivery: Boolean(body.sameDayDelivery ?? false),
      scheduledDelivery: Boolean(body.scheduledDelivery ?? false),
      minOrderPaise: Math.max(0, Number(body.minOrderPaise ?? 0)),
      deliveryRadiusKm: Math.max(0, Number(body.deliveryRadiusKm ?? 3)),
      deliveryChargePaise: Math.max(0, Number(body.deliveryChargePaise ?? 0)),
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
      { error: "Failed to provision retailer account." },
      { status: 500 }
    );
  }
}
