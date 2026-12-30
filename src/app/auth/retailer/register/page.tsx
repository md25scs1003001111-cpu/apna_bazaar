"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  LocateFixed,
  MapPin,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { useStore } from "@/context/StoreContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getPhoneOtpMode } from "@/lib/supabase/config";
import type { AuthenticatedAccount } from "@/lib/auth/types";
import {
  formatAuthErrorMessage,
  isValidOtpCode,
  normalizeEmail,
  normalizeIndianPhoneE164,
} from "@/lib/auth/validation";
import { BusinessType, ShopPhoto } from "@/types";

const SHOP_TYPE_OPTIONS = [
  "Grocery / Kirana Store",
  "Supermarket",
  "Fruits and Vegetables",
  "Dairy Products",
  "Bakery",
  "Snacks and Beverages",
  "General Store",
  "Household Essentials",
  "Personal Care",
  "Wholesale Grocery",
  "Other",
];

const PRODUCT_CATEGORY_OPTIONS = [
  "Rice and Grains",
  "Pulses and Dals",
  "Spices and Masalas",
  "Edible Oils and Ghee",
  "Dairy Products",
  "Fruits and Vegetables",
  "Snacks and Beverages",
  "Packaged Foods",
  "Household Cleaning",
  "Personal Care",
  "Other",
];

const PHOTO_SLOT_LABELS = [
  { key: "exterior", label: "Shop exterior / front elevation *" },
  { key: "interior", label: "Shop interior *" },
  { key: "shelves", label: "Product shelves *" },
  { key: "display", label: "Grocery products / display area (optional)" },
  { key: "extra", label: "Additional shop photograph (optional)" },
];

const STEP_TITLES = [
  "Owner Info",
  "Shop Info",
  "Address & Map",
  "Shop Photos",
  "Business & Legal",
  "Catalog & Services",
  "OTP & Submit",
  "Confirmation",
];

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];

export default function RetailerRegisterPage() {
  const { syncAuthenticatedAccount } = useStore();
  const otpMode = getPhoneOtpMode();
  const [step, setStep] = useState<number>(1);
  const [error, setError] = useState("");

  // Step 1: Owner Info (passwords kept strictly in local memory, never persisted)
  const [ownerName, setOwnerName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: Shop Info
  const [shopName, setShopName] = useState("");
  const [shopDescription, setShopDescription] = useState("");
  const [shopTypes, setShopTypes] = useState<string[]>([
    "Grocery / Kirana Store",
  ]);
  const [establishedYear, setEstablishedYear] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");

  // Step 3: Shop Address & Location
  const [shopNumber, setShopNumber] = useState("");
  const [street, setStreet] = useState("");
  const [locality, setLocality] = useState("");
  const [area, setArea] = useState("Indiranagar");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [stateName, setStateName] = useState("Karnataka");
  const [pinCode, setPinCode] = useState("560038");
  const [coords, setCoords] = useState({ lat: 12.9784, lng: 77.6408 });
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoMessage, setGeoMessage] = useState("");

  // Step 4: Shop Photos & Branding (user uploads only — zero stock photos!)
  const [logoUrl, setLogoUrl] = useState<string | undefined>(undefined);
  const [logoName, setLogoName] = useState("");
  const [slotPhotos, setSlotPhotos] = useState<Record<string, ShopPhoto | null>>({
    exterior: null,
    interior: null,
    shelves: null,
    display: null,
    extra: null,
  });
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});

  // Step 5: Business & Legal Info
  const [gstin, setGstin] = useState("");
  const [businessRegNumber, setBusinessRegNumber] = useState("");
  const [pan, setPan] = useState("");
  const [businessType, setBusinessType] =
    useState<BusinessType>("Sole Proprietorship");
  const [fssaiNumber, setFssaiNumber] = useState("");
  const [operatingHours, setOperatingHours] = useState("7:30 AM – 9:30 PM");
  const [weeklyClosingDay, setWeeklyClosingDay] = useState("Open all 7 days");
  const [acceptedPayments, setAcceptedPayments] = useState<string[]>([
    "UPI",
    "Cash at Counter / Delivery",
  ]);

  // Step 6: Products & Services Offered
  const [offeredCategories, setOfferedCategories] = useState<string[]>([
    "Rice and Grains",
    "Pulses and Dals",
    "Spices and Masalas",
    "Edible Oils and Ghee",
  ]);
  const [inStorePickup, setInStorePickup] = useState(true);
  const [homeDelivery, setHomeDelivery] = useState(true);
  const [sameDayDelivery, setSameDayDelivery] = useState(true);
  const [scheduledDelivery, setScheduledDelivery] = useState(false);
  const [minOrderAmount, setMinOrderAmount] = useState("100");
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState("3");
  const [deliveryCharge, setDeliveryCharge] = useState("20");

  // Step 7: Real Supabase Auth Verification & Submission
  const [verifyMethod, setVerifyMethod] = useState<"email" | "phone">("email");
  const [otpInput, setOtpInput] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [confirmAccurate, setConfirmAccurate] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);

  // Step 8: Confirmation IDs
  const [createdIds, setCreatedIds] = useState<{
    retailerId: string;
    shopId: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = window.setTimeout(
      () => setResendSeconds((s) => Math.max(0, s - 1)),
      1000
    );
    return () => window.clearTimeout(t);
  }, [resendSeconds]);

  const toggleMulti = (
    list: string[],
    setter: (next: string[]) => void,
    value: string
  ) => {
    setter(
      list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
    );
  };

  const processImageFile = (
    slotKey: string,
    slotLabel: string,
    file: File
  ) => {
    if (!ALLOWED_MIME.includes(file.type)) {
      setError("Unsupported image format. Please upload JPG, PNG, or WebP.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Image file size must be 5 MB or less.");
      return;
    }
    setError("");
    setUploadProgress((prev) => ({ ...prev, [slotKey]: 35 }));

    const reader = new FileReader();
    reader.onerror = () => {
      setUploadProgress((prev) => ({ ...prev, [slotKey]: 0 }));
      setError("Could not read the selected image. Please try another photo.");
    };
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      window.setTimeout(() => {
        setUploadProgress((prev) => ({ ...prev, [slotKey]: 100 }));
        if (slotKey === "logo") {
          setLogoUrl(dataUrl);
          setLogoName(file.name);
        } else {
          setSlotPhotos((prev) => ({
            ...prev,
            [slotKey]: {
              id: `photo-${slotKey}-${Date.now()}`,
              label: slotLabel,
              dataUrl,
              fileName: file.name,
              fileSizeBytes: file.size,
            },
          }));
        }
      }, 200);
    };
    reader.readAsDataURL(file);
  };

  const handleFileUpload = (
    slotKey: string,
    slotLabel: string,
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    processImageFile(slotKey, slotLabel, files[0]);
  };

  const handleMultiPhotoUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const emptyKeys = PHOTO_SLOT_LABELS.map((s) => s.key).filter(
      (k) => !slotPhotos[k]
    );
    Array.from(files)
      .slice(0, emptyKeys.length)
      .forEach((file, idx) => {
        const key = emptyKeys[idx];
        const label =
          PHOTO_SLOT_LABELS.find((s) => s.key === key)?.label ?? "Shop photo";
        processImageFile(key, label, file);
      });
  };

  const uploadedPhotosList = Object.values(slotPhotos).filter(
    (p): p is ShopPhoto => Boolean(p)
  );

  const startSupabaseAuth = async () => {
    setError("");
    setAuthNotice("");
    const supabase = createSupabaseBrowserClient();

    if (verifyMethod === "email") {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizeEmail(email),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/confirm?next=/auth/retailer/register`,
        },
      });
      if (signUpError) {
        setError(formatAuthErrorMessage(signUpError));
        return;
      }
      if (data.session) {
        setOtpVerified(true);
        setAuthNotice("Email verified and session active.");
      } else {
        setAuthNotice(
          "Confirmation email sent via Supabase Auth. Click the link in your inbox, then tap 'Check Verification'."
        );
      }
      setResendSeconds(60);
      return;
    }

    const e164 = normalizeIndianPhoneE164(mobile);
    if (!e164) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    const { error: otpError } = await supabase.auth.signInWithOtp({
      phone: e164,
    });
    if (otpError) {
      setError(formatAuthErrorMessage(otpError));
      return;
    }
    setOtpSent(true);
    setResendSeconds(60);
    setAuthNotice(
      otpMode === "test"
        ? "Test OTP mode active: no real SMS was sent. Use the fixed OTP configured in Supabase Auth."
        : "A 6-digit verification code has been sent to your mobile number."
    );
  };

  const checkRetailerVerification = async () => {
    setError("");
    const supabase = createSupabaseBrowserClient();
    if (verifyMethod === "email") {
      const { data } = await supabase.auth.getUser();
      if (!data.user || !data.user.email_confirmed_at) {
        setError(
          "Email not confirmed yet. Open the confirmation email sent to your inbox, then try again."
        );
        return;
      }
      setOtpVerified(true);
      setAuthNotice("Email verified.");
      return;
    }

    const e164 = normalizeIndianPhoneE164(mobile);
    if (!e164 || !isValidOtpCode(otpInput)) {
      setError("Enter a valid 6-digit OTP code.");
      return;
    }
    const { error: verifyError } = await supabase.auth.verifyOtp({
      phone: e164,
      token: otpInput.trim(),
      type: "sms",
    });
    if (verifyError) {
      setError(formatAuthErrorMessage(verifyError));
      return;
    }
    setOtpVerified(true);
    setOtpInput("");
    setAuthNotice("Mobile number verified.");
  };

  const handleLocateOnMap = () => {
    setError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoMessage(
        "Geolocation unavailable in this browser. Adjust pin position manually below."
      );
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setCoords({ lat, lng });
        setGeoMessage(
          `Captured shop coordinates (${lat}, ${lng}). You can fine-tune the pin below.`
        );
      },
      () => {
        setGeoLoading(false);
        setGeoMessage(
          "Location permission declined. Enter your address manually and adjust the pin selector below."
        );
      },
      { timeout: 6000 }
    );
  };

  const goNext = () => {
    setError("");
    if (step === 1) {
      const digits = mobile.replace(/\D/g, "").slice(-10);
      if (ownerName.trim().length < 2) {
        setError("Enter the shop owner's full name.");
        return;
      }
      if (!/^[6-9]\d{9}$/.test(digits)) {
        setError("Enter a valid 10-digit Indian mobile number.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError("Enter a valid email address.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      if (!contactPhone.trim()) {
        setContactPhone(mobile.trim());
      }
    }

    if (step === 2) {
      if (shopName.trim().length < 2) {
        setError("Enter your shop name.");
        return;
      }
      if (shopDescription.trim().length < 10) {
        setError("Provide a short description of your shop (min 10 chars).");
        return;
      }
      if (shopTypes.length === 0) {
        setError("Select at least one shop type.");
        return;
      }
      if (contactPhone.replace(/\D/g, "").length < 10) {
        setError("Enter a valid shop contact number.");
        return;
      }
    }

    if (step === 3) {
      if (
        !shopNumber.trim() ||
        !street.trim() ||
        !locality.trim() ||
        !area.trim() ||
        !city.trim() ||
        !stateName.trim()
      ) {
        setError("Fill in all required shop address fields.");
        return;
      }
      if (!/^\d{6}$/.test(pinCode.trim())) {
        setError("Enter a valid 6-digit PIN code.");
        return;
      }
    }

    if (step === 4) {
      if (uploadedPhotosList.length < 3) {
        setError(
          `Please upload at least 3 shop photographs (${uploadedPhotosList.length}/3 uploaded so far).`
        );
        return;
      }
    }

    if (step === 5) {
      if (
        gstin.trim() &&
        !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(
          gstin.trim()
        )
      ) {
        setError("GSTIN format appears invalid (15-character GSTIN) or leave blank.");
        return;
      }
    }

    if (step === 6) {
      if (offeredCategories.length === 0) {
        setError("Select at least one product category offered by your shop.");
        return;
      }
      if (!inStorePickup && !homeDelivery) {
        setError("Enable at least In-store Pickup or Home Delivery.");
        return;
      }
    }

    setStep((s) => Math.min(8, s + 1));
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!otpVerified) {
      setError("Complete email or mobile OTP verification first.");
      return;
    }
    if (!confirmAccurate || !agreeTerms || !agreePrivacy) {
      setError("Accept all three declaration and policy checkboxes to submit.");
      return;
    }
    setError("");
    setIsSubmitting(true);

    const businessTypeMap = {
      "Sole Proprietorship": "SOLE_PROPRIETORSHIP",
      Partnership: "PARTNERSHIP",
      "Private Limited": "PRIVATE_LIMITED",
      Other: "OTHER",
    } as const;

    try {
      const res = await fetch("/api/auth/provision/retailer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ownerName,
          mobile,
          email,
          alternatePhone,
          shopName,
          shopDescription,
          shopTypes,
          establishedYear: establishedYear ? Number(establishedYear) : undefined,
          contactPhone,
          contactEmail,
          address: {
            shopNumber: shopNumber.trim(),
            street: street.trim(),
            locality: locality.trim(),
            area: area.trim(),
            landmark: landmark.trim(),
            city: city.trim(),
            state: stateName.trim(),
            pinCode: pinCode.trim(),
          },
          coordinates: coords,
          gstin,
          businessRegNumber,
          pan,
          fssaiNumber,
          businessType: businessTypeMap[businessType],
          operatingHoursLabel: operatingHours,
          weeklyClosingDay,
          inStorePickup,
          homeDelivery,
          sameDayDelivery,
          scheduledDelivery,
          minOrderPaise: Math.max(0, Math.round((Number(minOrderAmount) || 0) * 100)),
          deliveryRadiusKm: Math.max(0, Number(deliveryRadiusKm) || 0),
          deliveryChargePaise: Math.max(0, Math.round((Number(deliveryCharge) || 0) * 100)),
        }),
      });

      const data = (await res.json()) as {
        account?: AuthenticatedAccount;
        error?: string;
      };

      if (!res.ok || !data.account?.retailer || !data.account.retailer.stores[0]) {
        setError(data.error ?? "Unable to submit retailer registration.");
        return;
      }

      setPassword("");
      setConfirmPassword("");
      setOtpInput("");

      syncAuthenticatedAccount(data.account, "retailer");
      setCreatedIds({
        retailerId: data.account.retailer.retailerCode,
        shopId: data.account.retailer.stores[0].storeCode,
      });
      setStep(8);
    } catch (err) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <RoleGuard allowedRole="retailer">
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <header className="bg-surface border-b border-outline-variant">
        <div className="max-w-4xl mx-auto px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
          <Link href="/auth/retailer" className="flex items-center gap-gutter-sm min-w-0">
            <BrandLogo size="sm" />
            <span className="font-headline text-title-md text-on-surface truncate">
              Apna Bazaar · Retailer Onboarding
            </span>
          </Link>
          <span className="px-gutter-sm py-0.5 rounded-full bg-accent-container text-on-accent-container font-label text-label-sm shrink-0">
            Step {step} of 8
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        {/* 8-Step Progress Bar */}
        <ol
          aria-label="Retailer registration steps"
          className="grid grid-cols-4 md:grid-cols-8 gap-gutter-xs"
        >
          {STEP_TITLES.map((title, idx) => {
            const num = idx + 1;
            const done = step > num;
            const active = step === num;
            return (
              <li key={title} className="flex flex-col gap-1">
                <div
                  className={`h-1.5 rounded-full ${
                    done || active ? "bg-primary" : "bg-outline-variant"
                  }`}
                />
                <span
                  className={`font-label text-label-sm truncate ${
                    active
                      ? "text-primary"
                      : done
                        ? "text-on-surface"
                        : "text-on-surface-variant"
                  }`}
                >
                  {num}. {title}
                </span>
              </li>
            );
          })}
        </ol>

        <section className="rounded-lg bg-surface border border-outline-variant p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          {/* Step 1: Owner Information */}
          {step === 1 && (
            <>
              <div>
                <h1 className="font-headline text-headline-md text-on-surface">
                  Step 1 · Owner Information
                </h1>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Primary details of the shop owner managing the Apna Bazaar
                  storefront.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Full Name of Shop Owner *
                  </span>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Mahesh Agarwal"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Mobile Number *
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="10-digit Indian mobile"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Email Address *
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourkirana.in"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Alternate Contact Number (optional)
                  </span>
                  <input
                    type="tel"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    placeholder="Shop landline or secondary phone"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Password *
                  </span>
                  <div className="relative flex items-center">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      className="w-full rounded border border-outline-variant bg-surface pl-gutter-md pr-10 py-gutter-sm text-body-md text-on-surface"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2 text-on-surface-variant"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Confirm Password *
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>
              </div>
            </>
          )}

          {/* Step 2: Shop Information */}
          {step === 2 && (
            <>
              <div>
                <h1 className="font-headline text-headline-md text-on-surface">
                  Step 2 · Shop Information
                </h1>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Tell neighbourhood shoppers about your store and select all
                  applicable store types.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Shop Name *
                  </span>
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Agarwal Kirana & Provision Store"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Year of Establishment (optional)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={establishedYear}
                    onChange={(e) =>
                      setEstablishedYear(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="e.g. 2008"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Shop Description *
                </span>
                <textarea
                  rows={3}
                  value={shopDescription}
                  onChange={(e) => setShopDescription(e.target.value)}
                  placeholder="Describe your specialties (fresh morning sabzi, chakki atta, monthly staples)..."
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
              </label>

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Shop Type (select one or more) *
                </span>
                <div className="flex flex-wrap gap-gutter-xs">
                  {SHOP_TYPE_OPTIONS.map((type) => {
                    const selected = shopTypes.includes(type);
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() =>
                          toggleMulti(shopTypes, setShopTypes, type)
                        }
                        className={`px-gutter-md py-1.5 rounded-full font-label text-label-sm border transition-colors duration-state-change ${
                          selected
                            ? "bg-primary text-on-primary border-primary"
                            : "bg-surface text-on-surface border-outline-variant hover:border-primary"
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Shop Contact Number *
                  </span>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Shop Email (optional)
                  </span>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="orders@yourshop.in"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>
              </div>
            </>
          )}

          {/* Step 3: Shop Address and Location */}
          {step === 3 && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
                <div>
                  <h1 className="font-headline text-headline-md text-on-surface">
                    Step 3 · Shop Address &amp; Location
                  </h1>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Exact street address and map coordinates so nearby customers
                    can locate your counter.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={geoLoading}
                  onClick={handleLocateOnMap}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-primary bg-secondary-container text-on-secondary-container font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors duration-state-change"
                >
                  <LocateFixed className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                  <span>
                    {geoLoading ? "Locating..." : "Locate My Shop on Map"}
                  </span>
                </button>
              </div>

              {geoMessage && (
                <div
                  role="status"
                  className="rounded bg-surface-container border border-outline-variant p-gutter-sm font-body text-body-sm text-on-surface"
                >
                  {geoMessage}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Shop Number / Building Number *
                  </span>
                  <input
                    type="text"
                    value={shopNumber}
                    onChange={(e) => setShopNumber(e.target.value)}
                    placeholder="e.g. Shop 14, Ground Floor"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Street / Road *
                  </span>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="e.g. 100 Feet Road"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Locality *
                  </span>
                  <input
                    type="text"
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="e.g. HAL 2nd Stage"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Area *
                  </span>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Landmark *
                  </span>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="e.g. Near Metro Pillar 78"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    City *
                  </span>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    State *
                  </span>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    PIN Code *
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) =>
                      setPinCode(e.target.value.replace(/\D/g, ""))
                    }
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums"
                  />
                </label>
              </div>

              {/* Interactive Map-Style Location Pin Confirmation Selector */}
              <div className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface">
                    Confirm Shop Pin Coordinates (Simulated Map Selector)
                  </span>
                  <span className="font-mono text-mono-md text-primary tabular-nums">
                    {coords.lat}, {coords.lng}
                  </span>
                </div>
                <div
                  role="application"
                  aria-label="Interactive neighbourhood pin selector"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const rx = (e.clientX - rect.left) / rect.width - 0.5;
                    const ry = (e.clientY - rect.top) / rect.height - 0.5;
                    setCoords({
                      lat: Number((12.9784 - ry * 0.02).toFixed(5)),
                      lng: Number((77.6408 + rx * 0.02).toFixed(5)),
                    });
                  }}
                  className="relative h-40 rounded bg-surface-container border border-outline-variant cursor-crosshair overflow-hidden flex items-center justify-center"
                >
                  <div className="absolute inset-0 opacity-40 grid grid-cols-6 grid-rows-3 pointer-events-none">
                    {Array.from({ length: 18 }).map((_, i) => (
                      <div key={i} className="border border-outline-variant" />
                    ))}
                  </div>
                  <div className="relative z-10 flex flex-col items-center gap-1 pointer-events-none">
                    <MapPin className="w-7 h-7 text-primary" strokeWidth={2} aria-hidden="true" />
                    <span className="px-gutter-sm py-0.5 rounded bg-surface border border-outline-variant font-label text-label-sm text-on-surface">
                      Click anywhere to adjust shop pin ({area})
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Step 4: Shop Photos and Branding */}
          {step === 4 && (
            <>
              <div>
                <h1 className="font-headline text-headline-md text-on-surface">
                  Step 4 · Shop Photos &amp; Branding
                </h1>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Upload 3–5 real photographs of your shop (JPG, PNG, or WebP,
                  max 5 MB each) and an optional shop logo.
                </p>
              </div>

              {/* Separate Shop Logo Upload */}
              <div className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md">
                  <div className="w-16 h-16 rounded-md bg-surface border border-outline-variant flex items-center justify-center overflow-hidden shrink-0">
                    {logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoUrl}
                        alt="Uploaded shop logo preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <BadgeCheck
                        className="w-7 h-7 text-on-surface-variant"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div>
                    <span className="font-label text-label-lg text-on-surface block">
                      Shop Logo (optional)
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {logoName
                        ? `${logoName} uploaded`
                        : "Square PNG or JPG recommended"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-sm">
                  <label className="px-gutter-md py-gutter-xs rounded border border-primary text-primary font-label text-label-md cursor-pointer hover:bg-secondary-container">
                    <span>{logoUrl ? "Replace logo" : "Upload logo"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) =>
                        handleFileUpload("logo", "Shop Logo", e.target.files)
                      }
                      className="sr-only"
                    />
                  </label>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoUrl(undefined);
                        setLogoName("");
                      }}
                      className="px-gutter-sm py-gutter-xs rounded border border-outline-variant text-error font-label text-label-sm"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Bulk Multi-Photo Upload */}
              <div className="rounded-md border-2 border-dashed border-outline-variant bg-surface-container-low p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                <div>
                  <span className="font-label text-label-md text-on-surface block">
                    Upload multiple shop photos at once ({uploadedPhotosList.length}/5
                    uploaded · minimum 3 required)
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Formats: JPG, PNG, WebP · Up to 5 MB per file
                  </span>
                </div>
                <label className="px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md cursor-pointer hover:opacity-90">
                  <span>Select multiple photos</span>
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleMultiPhotoUpload(e.target.files)}
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Individual Slot Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                {PHOTO_SLOT_LABELS.map((slot) => {
                  const photo = slotPhotos[slot.key];
                  const prog = uploadProgress[slot.key] ?? 0;

                  return (
                    <div
                      key={slot.key}
                      className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
                    >
                      <span className="font-label text-label-md text-on-surface">
                        {slot.label}
                      </span>

                      <div className="aspect-video w-full rounded bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center">
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={photo.dataUrl}
                            alt={slot.label}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-1 text-on-surface-variant">
                            <Camera
                              className="w-6 h-6"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span className="font-body text-body-sm">
                              No photo uploaded
                            </span>
                          </div>
                        )}
                      </div>

                      {prog > 0 && prog < 100 && (
                        <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                          <div
                            className="h-full bg-primary transition-all"
                            style={{ width: `${prog}%` }}
                          />
                        </div>
                      )}

                      {photo && (
                        <span className="font-body text-body-sm text-on-surface-variant truncate tabular-nums">
                          {photo.fileName} (
                          {(photo.fileSizeBytes / 1024).toFixed(0)} KB)
                        </span>
                      )}

                      <div className="flex items-center gap-gutter-xs mt-auto">
                        <label className="flex-1 text-center px-gutter-sm py-1.5 rounded border border-primary text-primary font-label text-label-sm cursor-pointer hover:bg-secondary-container">
                          <span>{photo ? "Replace" : "Upload photo"}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) =>
                              handleFileUpload(
                                slot.key,
                                slot.label,
                                e.target.files
                              )
                            }
                            className="sr-only"
                          />
                        </label>
                        {photo && (
                          <button
                            type="button"
                            onClick={() =>
                              setSlotPhotos((prev) => ({
                                ...prev,
                                [slot.key]: null,
                              }))
                            }
                            className="px-gutter-sm py-1.5 rounded border border-outline-variant text-error font-label text-label-sm"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Step 5: Business and Legal Information */}
          {step === 5 && (
            <>
              <div>
                <h1 className="font-headline text-headline-md text-on-surface">
                  Step 5 · Business &amp; Legal Information
                </h1>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Tax and registration numbers are optional for small kirana
                  shops. We do not collect sensitive documents in this frontend
                  prototype.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Business Type *
                  </span>
                  <select
                    value={businessType}
                    onChange={(e) =>
                      setBusinessType(e.target.value as BusinessType)
                    }
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  >
                    <option value="Sole Proprietorship">
                      Sole Proprietorship
                    </option>
                    <option value="Partnership">Partnership</option>
                    <option value="Private Limited">Private Limited</option>
                    <option value="Other">Other</option>
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Business Operating Hours *
                  </span>
                  <input
                    type="text"
                    value={operatingHours}
                    onChange={(e) => setOperatingHours(e.target.value)}
                    placeholder="7:30 AM – 9:30 PM"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    GSTIN Number (optional)
                  </span>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="Leave blank if unregistered"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    FSSAI Licence Number (optional)
                  </span>
                  <input
                    type="text"
                    value={fssaiNumber}
                    onChange={(e) => setFssaiNumber(e.target.value)}
                    placeholder="14-digit FSSAI (if applicable)"
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Business Registration / Udyam Number (optional)
                  </span>
                  <input
                    type="text"
                    value={businessRegNumber}
                    onChange={(e) => setBusinessRegNumber(e.target.value)}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    PAN Number (optional)
                  </span>
                  <input
                    type="text"
                    value={pan}
                    onChange={(e) => setPan(e.target.value.toUpperCase())}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Weekly Closing Day
                  </span>
                  <select
                    value={weeklyClosingDay}
                    onChange={(e) => setWeeklyClosingDay(e.target.value)}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  >
                    <option value="Open all 7 days">Open all 7 days</option>
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Sunday">Sunday</option>
                  </select>
                </label>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Payment Methods Accepted
                  </span>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {[
                      "UPI",
                      "Cash at Counter / Delivery",
                      "Cards (POS)",
                    ].map((pm) => {
                      const active = acceptedPayments.includes(pm);
                      return (
                        <button
                          key={pm}
                          type="button"
                          onClick={() =>
                            toggleMulti(acceptedPayments, setAcceptedPayments, pm)
                          }
                          className={`px-3 py-1 rounded-full font-label text-label-sm border ${
                            active
                              ? "bg-primary text-on-primary border-primary"
                              : "bg-surface text-on-surface border-outline-variant"
                          }`}
                        >
                          {pm}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Step 6: Products and Services Offered */}
          {step === 6 && (
            <>
              <div>
                <h1 className="font-headline text-headline-md text-on-surface">
                  Step 6 · Products &amp; Services Offered
                </h1>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Select the categories you stock and how customers can collect
                  or receive orders.
                </p>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Product Categories *
                </span>
                <div className="flex flex-wrap gap-gutter-xs">
                  {PRODUCT_CATEGORY_OPTIONS.map((cat) => {
                    const selected = offeredCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          toggleMulti(
                            offeredCategories,
                            setOfferedCategories,
                            cat
                          )
                        }
                        className={`px-gutter-md py-1.5 rounded-full font-label text-label-sm border transition-colors duration-state-change ${
                          selected
                            ? "bg-primary text-on-primary border-primary"
                            : "bg-surface text-on-surface border-outline-variant hover:border-primary"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Fulfillment Services
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  {[
                    {
                      label: "In-store Pickup",
                      checked: inStorePickup,
                      set: setInStorePickup,
                    },
                    {
                      label: "Home Delivery",
                      checked: homeDelivery,
                      set: setHomeDelivery,
                    },
                    {
                      label: "Same-day Delivery",
                      checked: sameDayDelivery,
                      set: setSameDayDelivery,
                    },
                    {
                      label: "Scheduled Delivery",
                      checked: scheduledDelivery,
                      set: setScheduledDelivery,
                    },
                  ].map((srv) => (
                    <label
                      key={srv.label}
                      className="flex items-center gap-gutter-sm p-gutter-md rounded border border-outline-variant bg-surface-container-low cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={srv.checked}
                        onChange={(e) => srv.set(e.target.checked)}
                        className="rounded border-outline-variant text-primary focus:ring-primary"
                      />
                      <span className="font-label text-label-md text-on-surface">
                        {srv.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Minimum Order Amount (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(e.target.value)}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Delivery Radius (km)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={deliveryRadiusKm}
                    onChange={(e) => setDeliveryRadiusKm(e.target.value)}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Delivery Charges (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={deliveryCharge}
                    onChange={(e) => setDeliveryCharge(e.target.value)}
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums"
                  />
                </label>
              </div>
            </>
          )}

          {/* Step 7: Mobile Verification and Final Submission */}
          {step === 7 && (
            <form onSubmit={handleFinalSubmit} className="flex flex-col gap-gutter-lg">
              <div>
                <h1 className="font-headline text-headline-md text-on-surface">
                  Step 7 · Mobile Verification &amp; Final Summary
                </h1>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Verify your mobile number and review your shop registration
                  summary before submitting.
                </p>
              </div>

              {/* Dev-Only OTP Box */}
              <div className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface">
                    Verify Account via Supabase Auth ({otpMode === "test" ? "Test OTP Mode" : "Live SMS"})
                  </span>
                  <button
                    type="button"
                    disabled={resendSeconds > 0}
                    onClick={() => void startSupabaseAuth()}
                    className="font-label text-label-sm text-primary hover:underline disabled:text-on-surface-variant"
                  >
                    {resendSeconds > 0
                      ? `Resend in ${resendSeconds}s`
                      : verifyMethod === "email"
                        ? "Send Confirmation Email"
                        : otpSent
                          ? "Resend OTP"
                          : "Send OTP"}
                  </button>
                </div>

                {!otpVerified ? (
                  <>
                    <div className="grid grid-cols-2 rounded bg-surface-container p-1 border border-outline-variant">
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyMethod("email");
                          setError("");
                          setAuthNotice("");
                        }}
                        className={`min-h-[40px] rounded font-label text-label-sm ${
                          verifyMethod === "email"
                            ? "bg-surface text-primary border border-outline-variant"
                            : "text-on-surface-variant"
                        }`}
                      >
                        Email Verification
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyMethod("phone");
                          setError("");
                          setAuthNotice("");
                        }}
                        className={`min-h-[40px] rounded font-label text-label-sm ${
                          verifyMethod === "phone"
                            ? "bg-surface text-primary border border-outline-variant"
                            : "text-on-surface-variant"
                        }`}
                      >
                        Mobile OTP ({otpMode === "test" ? "Test" : "SMS"})
                      </button>
                    </div>

                    {authNotice && (
                      <div role="status" className="rounded bg-surface-container border border-outline-variant p-gutter-sm font-body text-body-sm text-on-surface-variant">
                        {authNotice}
                      </div>
                    )}

                    {verifyMethod === "email" ? (
                      <div className="flex flex-wrap gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => void startSupabaseAuth()}
                          disabled={resendSeconds > 0}
                          className="min-h-[44px] px-gutter-lg py-gutter-sm rounded border border-primary text-primary font-label text-label-md disabled:opacity-60"
                        >
                          Send Email Link
                        </button>
                        <button
                          type="button"
                          onClick={() => void checkRetailerVerification()}
                          className="min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md"
                        >
                          Check Verification
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) =>
                            setOtpInput(e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="Enter 6-digit OTP"
                          className="flex-1 min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-base md:text-mono-md text-on-surface tracking-widest"
                        />
                        <button
                          type="button"
                          onClick={() => void checkRetailerVerification()}
                          className="min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md shrink-0"
                        >
                          Verify OTP
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-gutter-xs text-success font-label text-label-md">
                    <CheckCircle2 className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
                    <span>Account verified with Supabase Auth</span>
                  </div>
                )}
              </div>

              {/* Registration Summary */}
              <div className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-md grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Owner &amp; Contact
                  </span>
                  <span className="font-body text-body-md text-on-surface block">
                    {ownerName} · {mobile}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {email}
                  </span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Shop &amp; Address
                  </span>
                  <span className="font-body text-body-md text-on-surface block">
                    {shopName} ({shopTypes.join(", ")})
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {shopNumber}, {street}, {area}, {city} {pinCode}
                  </span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Uploaded Media &amp; Legal
                  </span>
                  <span className="font-body text-body-sm text-on-surface block">
                    {uploadedPhotosList.length} shop photos
                    {logoUrl ? " + shop logo" : ""} · {businessType}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    GSTIN: {gstin.trim() || "Not provided (optional)"}
                  </span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Categories &amp; Fulfillment
                  </span>
                  <span className="font-body text-body-sm text-on-surface block">
                    {offeredCategories.length} categories selected
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {inStorePickup ? "Pickup" : ""}
                    {inStorePickup && homeDelivery ? " & " : ""}
                    {homeDelivery
                      ? `Delivery (₹${deliveryCharge}, ${deliveryRadiusKm} km)`
                      : ""}
                  </span>
                </div>
              </div>

              {/* Required Checkboxes */}
              <div className="flex flex-col gap-gutter-sm">
                {[
                  {
                    label: "I confirm that the information provided is accurate.",
                    checked: confirmAccurate,
                    set: setConfirmAccurate,
                  },
                  {
                    label: "I agree to the platform's Terms and Conditions.",
                    checked: agreeTerms,
                    set: setAgreeTerms,
                  },
                  {
                    label: "I agree to the Privacy Policy.",
                    checked: agreePrivacy,
                    set: setAgreePrivacy,
                  },
                ].map((cb) => (
                  <label
                    key={cb.label}
                    className="flex items-center gap-gutter-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={cb.checked}
                      onChange={(e) => cb.set(e.target.checked)}
                      className="rounded border-outline-variant text-primary focus:ring-primary"
                    />
                    <span className="font-body text-body-md text-on-surface">
                      {cb.label}
                    </span>
                  </label>
                ))}
              </div>

              {error && (
                <p role="alert" className="font-body text-body-sm text-error">
                  {error}
                </p>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep(6);
                  }}
                  className="min-h-[44px] px-gutter-md py-gutter-sm rounded border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto px-gutter-xl min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? "Submitting..." : "Submit Retailer Registration"}
                </button>
              </div>
            </form>
          )}

          {/* Step 8: Registration Confirmation and Approval */}
          {step === 8 && createdIds && (
            <div className="flex flex-col items-center text-center gap-gutter-md py-gutter-md">
              <div className="w-14 h-14 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center">
                <Clock className="w-8 h-8" strokeWidth={1.85} aria-hidden="true" />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <span className="px-gutter-md py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm self-center">
                  Application Status: Pending Verification
                </span>
                <h1 className="font-headline text-headline-md text-on-surface mt-1">
                  Retailer Registration Submitted
                </h1>
                <p className="font-body text-body-md text-on-surface-variant max-w-lg">
                  Your shop <strong>{shopName}</strong> has been registered in
                  the prototype queue. New shops remain hidden from the public
                  customer marketplace until approved.
                </p>
              </div>

              <div className="w-full max-w-md rounded-md bg-surface-container border border-outline-variant p-gutter-md grid grid-cols-2 gap-gutter-md text-left">
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Retailer ID
                  </span>
                  <span className="font-mono text-mono-md text-primary font-semibold">
                    {createdIds.retailerId}
                  </span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Shop ID
                  </span>
                  <span className="font-mono text-mono-md text-primary font-semibold">
                    {createdIds.shopId}
                  </span>
                </div>
              </div>

              <Link
                href="/owner"
                className="px-gutter-xl min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
              >
                Open Retailer Application Status Dashboard
              </Link>
            </div>
          )}

          {/* Shared Wizard Navigation for Steps 1..6 */}
          {step >= 1 && step <= 6 && (
            <>
              {error && (
                <p role="alert" className="font-body text-body-sm text-error">
                  {error}
                </p>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setStep((s) => Math.max(1, s - 1));
                    }}
                    className="min-h-[44px] px-gutter-md py-gutter-sm rounded border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container"
                  >
                    Back
                  </button>
                ) : (
                  <Link
                    href="/owner/login"
                    className="min-h-[44px] inline-flex items-center justify-center sm:justify-start font-label text-label-md text-primary hover:underline"
                  >
                    Already registered? Sign in
                  </Link>
                )}

                <button
                  type="button"
                  onClick={goNext}
                  className="w-full sm:w-auto px-gutter-xl min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
                >
                  Save &amp; Continue
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
    </RoleGuard>
  );
}
