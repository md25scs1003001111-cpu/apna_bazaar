import "server-only";
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";
import { prisma as db } from "@/lib/db";
import type {
  AppRole,
  AuthenticatedAccount,
  ProvisionCustomerInput,
  ProvisionRetailerInput,
} from "./types";
import { normalizeEmail, normalizeIndianPhoneE164 } from "./validation";

export class AuthProvisioningError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = "PROVISIONING_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function buildInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "AB"
  );
}

function generateCode(prefix: "AB-CUS" | "AB-RET" | "AB-SHOP"): string {
  const num = Math.floor(100000 + Math.random() * 899999);
  return `${prefix}-${num}`;
}

export function mapAuthUserToVerifiedFlags(authUser: SupabaseAuthUser) {
  return {
    email: authUser.email ? normalizeEmail(authUser.email) : null,
    phone: authUser.phone ? normalizeIndianPhoneE164(authUser.phone) ?? authUser.phone : null,
    emailVerified: Boolean(authUser.email_confirmed_at),
    phoneVerified: Boolean(authUser.phone_confirmed_at),
  };
}

export async function loadAuthenticatedAccountByAuthUser(
  authUser: SupabaseAuthUser
): Promise<AuthenticatedAccount | null> {
  const appUser = await db.user.findUnique({
    where: { authProviderId: authUser.id },
    include: {
      profile: true,
      roles: true,
      customerProfile: true,
      retailer: {
        include: {
          stores: {
            select: {
              id: true,
              storeCode: true,
              name: true,
              approvalStatus: true,
              isOpen: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });

  if (!appUser) {
    return null;
  }

  const flags = mapAuthUserToVerifiedFlags(authUser);
  const roles = appUser.roles.map((r) => r.role as AppRole);

  return {
    appUserId: appUser.id,
    authUserId: authUser.id,
    email: flags.email ?? appUser.email,
    phone: flags.phone ?? appUser.phone,
    emailVerified: flags.emailVerified,
    phoneVerified: flags.phoneVerified,
    displayName:
      appUser.profile?.displayName ??
      appUser.customerProfile?.fullName ??
      appUser.retailer?.ownerName ??
      flags.email ??
      flags.phone ??
      "Apna Bazaar User",
    roles,
    customer: appUser.customerProfile
      ? {
          id: appUser.customerProfile.id,
          customerCode: appUser.customerProfile.customerCode,
          fullName: appUser.customerProfile.fullName,
          locationLabel: appUser.customerProfile.locationLabel,
          locationArea: appUser.customerProfile.locationArea,
          locationCity: appUser.customerProfile.locationCity,
          locationPin: appUser.customerProfile.locationPin,
        }
      : null,
    retailer: appUser.retailer
      ? {
          id: appUser.retailer.id,
          retailerCode: appUser.retailer.retailerCode,
          ownerName: appUser.retailer.ownerName,
          applicationStatus: appUser.retailer.applicationStatus,
          stores: appUser.retailer.stores,
        }
      : null,
  };
}

/**
 * Ensures there is no duplicate/unlinked application user occupying the same
 * email or phone before creating a new `public.users` row.
 * NEVER auto-merges accounts based on unverified email/phone input.
 */
async function assertNoIdentityConflict(
  authUserId: string,
  email: string | null,
  phone: string | null
) {
  if (email) {
    const existingByEmail = await db.user.findUnique({ where: { email } });
    if (existingByEmail && existingByEmail.authProviderId !== authUserId) {
      throw new AuthProvisioningError(
        "An account already exists with this email address. Please sign in to the existing account or contact support for verified recovery.",
        409,
        "EMAIL_CONFLICT"
      );
    }
  }
  if (phone) {
    const existingByPhone = await db.user.findUnique({ where: { phone } });
    if (existingByPhone && existingByPhone.authProviderId !== authUserId) {
      throw new AuthProvisioningError(
        "An account already exists with this mobile number. Please sign in to the existing account or contact support for verified recovery.",
        409,
        "PHONE_CONFLICT"
      );
    }
  }
}

/**
 * Idempotent Customer provisioning for an authenticated Supabase Auth user.
 * - Never grants `'admin'` or `'retailer'`.
 * - Refuses to convert an existing Retailer/Admin-only account silently.
 * - Only trusts `email`/`phone` verified by Supabase Auth (or stores optional
 *   unverified contact info safely on the profile without auto-merging).
 */
export async function provisionCustomerAccount(
  authUser: SupabaseAuthUser,
  input: ProvisionCustomerInput
): Promise<AuthenticatedAccount> {
  const fullName = input.fullName.trim();
  if (fullName.length < 2) {
    throw new AuthProvisioningError("Full name must be at least 2 characters.");
  }

  const flags = mapAuthUserToVerifiedFlags(authUser);
  const verifiedPhone = flags.phone;
  const verifiedEmail = flags.email;
  const requestedPhone = input.phone ? normalizeIndianPhoneE164(input.phone) : null;

  await assertNoIdentityConflict(
    authUser.id,
    verifiedEmail,
    verifiedPhone ?? requestedPhone
  );

  await db.$transaction(async (tx) => {
    let appUser = await tx.user.findUnique({
      where: { authProviderId: authUser.id },
      include: { roles: true, customerProfile: true },
    });

    if (appUser) {
      const roles = appUser.roles.map((r) => r.role);
      if (roles.includes("retailer") && !roles.includes("customer")) {
        throw new AuthProvisioningError(
          "This account is registered as a Retailer. Please sign in using the Retailer portal or use a separate email/mobile for a Customer account.",
          403,
          "ROLE_CONFLICT"
        );
      }
      if (roles.includes("admin") && !roles.includes("customer")) {
        throw new AuthProvisioningError(
          "Administrative accounts cannot register as customers.",
          403,
          "ROLE_CONFLICT"
        );
      }
      appUser = await tx.user.update({
        where: { id: appUser.id },
        data: {
          email: verifiedEmail ?? appUser.email,
          phone: verifiedPhone ?? appUser.phone ?? requestedPhone,
          isVerified: flags.emailVerified || flags.phoneVerified,
        },
        include: { roles: true, customerProfile: true },
      });
    } else {
      appUser = await tx.user.create({
        data: {
          authProviderId: authUser.id,
          email: verifiedEmail,
          phone: verifiedPhone ?? requestedPhone,
          isVerified: flags.emailVerified || flags.phoneVerified,
          isActive: true,
        },
        include: { roles: true, customerProfile: true },
      });
    }

    await tx.userProfile.upsert({
      where: { userId: appUser.id },
      update: {
        displayName: fullName,
        initials: buildInitials(fullName),
      },
      create: {
        userId: appUser.id,
        displayName: fullName,
        initials: buildInitials(fullName),
      },
    });

    await tx.userRoleAssignment.upsert({
      where: {
        userId_role: {
          userId: appUser.id,
          role: "customer",
        },
      },
      update: {},
      create: {
        userId: appUser.id,
        role: "customer",
      },
    });

    const customerProfile =
      appUser.customerProfile ??
      (await tx.customerProfile.create({
        data: {
          userId: appUser.id,
          customerCode: generateCode("AB-CUS"),
          fullName,
          locationLabel: input.location?.label ?? null,
          locationArea: input.location?.area ?? null,
          locationCity: input.location?.city ?? null,
          locationPin: input.location?.pinCode ?? null,
          locationLat: input.location?.lat ?? null,
          locationLng: input.location?.lng ?? null,
          locationSource: input.location?.source ?? null,
        },
      }));

    if (input.address) {
      const existingCount = await tx.customerAddress.count({
        where: { customerId: customerProfile.id },
      });
      if (existingCount === 0) {
        await tx.customerAddress.create({
          data: {
            customerId: customerProfile.id,
            houseNumber: input.address.houseNumber.trim(),
            street: input.address.street.trim(),
            area: input.address.area.trim(),
            landmark: input.address.landmark?.trim() || null,
            city: input.address.city.trim(),
            state: input.address.state.trim(),
            pinCode: input.address.pinCode.trim(),
            addressType: input.address.addressType ?? "Home",
            isDefault: true,
          },
        });
      }
    }
  });

  const hydrated = await loadAuthenticatedAccountByAuthUser(authUser);
  if (!hydrated) {
    throw new AuthProvisioningError("Failed to load provisioned customer account.", 500);
  }
  return hydrated;
}

/**
 * Idempotent Retailer provisioning for an authenticated Supabase Auth user.
 * - Always creates retailer & store with `PENDING_VERIFICATION` and `isMockSeed: false`.
 * - Never grants `'admin'` or auto-approves stores.
 * - Refuses to convert an existing Customer-only account silently.
 */
export async function provisionRetailerAccount(
  authUser: SupabaseAuthUser,
  input: ProvisionRetailerInput
): Promise<AuthenticatedAccount> {
  const ownerName = input.ownerName.trim();
  const shopName = input.shopName.trim();
  const normalizedPhone = normalizeIndianPhoneE164(input.mobile);
  const normalizedEmail = normalizeEmail(input.email);

  if (ownerName.length < 2) {
    throw new AuthProvisioningError("Owner name must be at least 2 characters.");
  }
  if (!normalizedPhone) {
    throw new AuthProvisioningError("Enter a valid 10-digit Indian mobile number.");
  }
  if (shopName.length < 2) {
    throw new AuthProvisioningError("Shop name must be at least 2 characters.");
  }

  const flags = mapAuthUserToVerifiedFlags(authUser);
  await assertNoIdentityConflict(
    authUser.id,
    flags.email ?? normalizedEmail,
    flags.phone ?? normalizedPhone
  );

  await db.$transaction(async (tx) => {
    let appUser = await tx.user.findUnique({
      where: { authProviderId: authUser.id },
      include: { roles: true, retailer: true, retailerProfile: true },
    });

    if (appUser) {
      const roles = appUser.roles.map((r) => r.role);
      if (roles.includes("customer") && !roles.includes("retailer")) {
        throw new AuthProvisioningError(
          "This account is registered as a Customer. Please use a separate email/mobile for a Retailer account.",
          403,
          "ROLE_CONFLICT"
        );
      }
      if (roles.includes("admin") && !roles.includes("retailer")) {
        throw new AuthProvisioningError(
          "Administrative accounts cannot register as retailers.",
          403,
          "ROLE_CONFLICT"
        );
      }
      appUser = await tx.user.update({
        where: { id: appUser.id },
        data: {
          email: flags.email ?? appUser.email ?? normalizedEmail,
          phone: flags.phone ?? appUser.phone ?? normalizedPhone,
          isVerified: flags.emailVerified || flags.phoneVerified,
        },
        include: { roles: true, retailer: true, retailerProfile: true },
      });
    } else {
      appUser = await tx.user.create({
        data: {
          authProviderId: authUser.id,
          email: flags.email ?? normalizedEmail,
          phone: flags.phone ?? normalizedPhone,
          isVerified: flags.emailVerified || flags.phoneVerified,
          isActive: true,
        },
        include: { roles: true, retailer: true, retailerProfile: true },
      });
    }

    await tx.userProfile.upsert({
      where: { userId: appUser.id },
      update: {
        displayName: ownerName,
        initials: buildInitials(ownerName),
      },
      create: {
        userId: appUser.id,
        displayName: ownerName,
        initials: buildInitials(ownerName),
      },
    });

    await tx.userRoleAssignment.upsert({
      where: {
        userId_role: {
          userId: appUser.id,
          role: "retailer",
        },
      },
      update: {},
      create: {
        userId: appUser.id,
        role: "retailer",
      },
    });

    if (!appUser.retailer) {
      const retailerCode = generateCode("AB-RET");
      const storeCode = generateCode("AB-SHOP");

      await tx.retailerProfile.upsert({
        where: { userId: appUser.id },
        update: {
          ownerName,
          alternatePhone: input.alternatePhone?.trim() || null,
        },
        create: {
          userId: appUser.id,
          retailerCode,
          ownerName,
          alternatePhone: input.alternatePhone?.trim() || null,
        },
      });

      const retailer = await tx.retailer.create({
        data: {
          userId: appUser.id,
          retailerCode,
          ownerName,
          mobile: normalizedPhone,
          email: normalizedEmail,
          alternatePhone: input.alternatePhone?.trim() || null,
          applicationStatus: "PENDING_VERIFICATION",
        },
      });

      const formattedAddress = [
        input.address.shopNumber,
        input.address.street,
        input.address.locality,
        input.address.area,
        input.address.city,
        input.address.state,
        input.address.pinCode,
      ]
        .map((s) => s.trim())
        .filter(Boolean)
        .join(", ");

      await tx.store.create({
        data: {
          storeCode,
          retailerId: retailer.id,
          name: shopName,
          shortName: shopName.split(" ").slice(0, 2).join(" "),
          description: input.shopDescription.trim(),
          shopTypes: input.shopTypes,
          establishedYear: input.establishedYear ?? null,
          contactPhone: input.contactPhone.trim() || normalizedPhone,
          contactEmail: input.contactEmail?.trim() || null,
          shopNumber: input.address.shopNumber.trim(),
          street: input.address.street.trim(),
          locality: input.address.locality.trim(),
          area: input.address.area.trim(),
          landmark: input.address.landmark?.trim() || null,
          city: input.address.city.trim(),
          state: input.address.state.trim(),
          pinCode: input.address.pinCode.trim(),
          formattedAddress,
          latitude: input.coordinates.lat,
          longitude: input.coordinates.lng,
          gstin: input.gstin?.trim() || null,
          businessRegNumber: input.businessRegNumber?.trim() || null,
          pan: input.pan?.trim() || null,
          fssaiNumber: input.fssaiNumber?.trim() || null,
          businessType: input.businessType ?? "SOLE_PROPRIETORSHIP",
          operatingHoursLabel: input.operatingHoursLabel.trim(),
          weeklyClosingDay: input.weeklyClosingDay?.trim() || null,
          inStorePickup: input.inStorePickup,
          homeDelivery: input.homeDelivery,
          sameDayDelivery: input.sameDayDelivery,
          scheduledDelivery: input.scheduledDelivery,
          minOrderPaise: Math.max(0, Math.round(input.minOrderPaise)),
          deliveryRadiusKm: Math.max(0, input.deliveryRadiusKm),
          deliveryChargePaise: Math.max(0, Math.round(input.deliveryChargePaise)),
          approvalStatus: "PENDING_VERIFICATION",
          isOpen: true,
          isMockSeed: false,
        },
      });
    }
  });

  const hydrated = await loadAuthenticatedAccountByAuthUser(authUser);
  if (!hydrated) {
    throw new AuthProvisioningError("Failed to load provisioned retailer account.", 500);
  }
  return hydrated;
}
