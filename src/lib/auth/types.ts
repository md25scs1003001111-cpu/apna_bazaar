export type AppRole = "customer" | "retailer" | "admin";

export type ApplicationStatusApi =
  | "PENDING_VERIFICATION"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "ADDITIONAL_INFO_REQUIRED";

export interface AuthenticatedAccount {
  appUserId: string;
  authUserId: string;
  email: string | null;
  phone: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  displayName: string;
  roles: AppRole[];
  customer: {
    id: string;
    customerCode: string;
    fullName: string;
    locationLabel: string | null;
    locationArea: string | null;
    locationCity: string | null;
    locationPin: string | null;
  } | null;
  retailer: {
    id: string;
    retailerCode: string;
    ownerName: string;
    applicationStatus: ApplicationStatusApi;
    stores: {
      id: string;
      storeCode: string;
      name: string;
      approvalStatus: ApplicationStatusApi;
      isOpen: boolean;
    }[];
  } | null;
}

export interface ProvisionCustomerInput {
  fullName: string;
  phone?: string;
  address?: {
    houseNumber: string;
    street: string;
    area: string;
    landmark?: string;
    city: string;
    state: string;
    pinCode: string;
    addressType?: "Home" | "Work" | "Other";
  };
  location?: {
    label: string;
    area: string;
    city: string;
    pinCode: string;
    lat?: number;
    lng?: number;
    source: "gps" | "manual" | "skipped";
  };
}

export interface ProvisionRetailerInput {
  ownerName: string;
  mobile: string;
  email: string;
  alternatePhone?: string;
  shopName: string;
  shopDescription: string;
  shopTypes: string[];
  establishedYear?: number;
  contactPhone: string;
  contactEmail?: string;
  address: {
    shopNumber: string;
    street: string;
    locality: string;
    area: string;
    landmark?: string;
    city: string;
    state: string;
    pinCode: string;
  };
  coordinates: {
    lat: number;
    lng: number;
  };
  gstin?: string;
  businessRegNumber?: string;
  pan?: string;
  fssaiNumber?: string;
  businessType?:
    | "SOLE_PROPRIETORSHIP"
    | "PARTNERSHIP"
    | "PRIVATE_LIMITED"
    | "OTHER";
  operatingHoursLabel: string;
  weeklyClosingDay?: string;
  inStorePickup: boolean;
  homeDelivery: boolean;
  sameDayDelivery: boolean;
  scheduledDelivery: boolean;
  minOrderPaise: number;
  deliveryRadiusKm: number;
  deliveryChargePaise: number;
}
