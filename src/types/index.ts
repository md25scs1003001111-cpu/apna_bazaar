export type LanguageMode = "en" | "hi" | "hinglish";

export type UserRole = "customer" | "retailer";

export type CategorySlug =
  | "all"
  | "atta-grains"
  | "rice-pulses"
  | "spices-masalas"
  | "oils-ghee"
  | "fresh-sabzi"
  | "tea-snacks"
  | "dairy-bakery";

export interface Category {
  slug: Exclude<CategorySlug, "all">;
  name: string;
  hindiName: string;
  image: string;
  alt: string;
}

export type UnitType = "kg" | "gram" | "litre" | "ml" | "packet" | "piece";

export type ApplicationStatus =
  | "Pending Verification"
  | "Under Review"
  | "Approved"
  | "Rejected"
  | "Additional Information Required";

export type AddressType = "Home" | "Work" | "Other";

export interface CustomerAddress {
  id: string;
  houseNumber: string;
  street: string;
  area: string;
  landmark?: string;
  city: string;
  state: string;
  pinCode: string;
  addressType: AddressType;
  isDefault?: boolean;
}

export interface GeoLocationInfo {
  label: string;
  city: string;
  area: string;
  pinCode: string;
  lat?: number;
  lng?: number;
  source: "gps" | "manual" | "skipped";
}

export interface Customer {
  id: string; // e.g. AB-CUS-100001
  fullName: string;
  initials: string;
  mobile: string;
  email?: string;
  preferredLanguage: LanguageMode;
  addresses: CustomerAddress[];
  location?: GeoLocationInfo;
  favouriteStoreIds: string[];
  savedProductIds: string[];
  createdAtLabel: string;
}

export interface ShopPhoto {
  id: string;
  label: string;
  dataUrl: string;
  fileName: string;
  fileSizeBytes: number;
}

export type BusinessType =
  | "Sole Proprietorship"
  | "Partnership"
  | "Private Limited"
  | "Other";

export interface Store {
  id: string; // e.g. AB-SHOP-100001
  retailerId: string; // e.g. AB-RET-100001
  name: string;
  shortName: string;
  description: string;
  shopTypes: string[];
  establishedYear?: string;
  contactPhone: string;
  contactEmail?: string;
  address: {
    shopNumber: string;
    street: string;
    locality: string;
    area: string;
    landmark: string;
    city: string;
    state: string;
    pinCode: string;
    formatted: string;
  };
  coordinates: {
    lat: number;
    lng: number;
  };
  logoUrl?: string;
  photos: ShopPhoto[];
  legalInfo: {
    gstin?: string;
    businessRegNumber?: string;
    pan?: string;
    businessType: BusinessType;
    fssaiNumber?: string;
    operatingHours: string;
  };
  offeredCategories: string[];
  services: {
    inStorePickup: boolean;
    homeDelivery: boolean;
    sameDayDelivery: boolean;
    scheduledDelivery: boolean;
  };
  minOrderAmount: number;
  deliveryRadiusKm: number;
  deliveryCharge: number;
  freeDeliveryAbove?: number;
  pickupAvailable: boolean;
  isOpen: boolean;
  openingTime: string;
  closingTime: string;
  defaultPrepTime: string;
  estimatedDeliveryLabel?: string;
  rating?: number;
  reviewCount?: number;
  offerTag?: string;
  distanceKm: number;
  approvalStatus: ApplicationStatus;
  rejectionReason?: string;
  additionalInfoNote?: string;
  dashboardLanguage: string;
  smsOrderAlert: boolean;
  morningStockSummary: boolean;
  isMockSeed?: boolean;
}

export interface Retailer {
  id: string; // e.g. AB-RET-100001
  shopId: string; // e.g. AB-SHOP-100001
  ownerName: string;
  mobile: string;
  email: string;
  alternatePhone?: string;
  applicationStatus: ApplicationStatus;
  rejectionReason?: string;
  additionalInfoNote?: string;
  submittedAtLabel: string;
}

/**
 * Canonical catalog item (brand, grade, packSize, and unit are matched across stores).
 */
export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  grade: string;
  category: Exclude<CategorySlug, "all">;
  categoryLabel: string;
  packSize: string;
  unit: UnitType;
  mrp?: number;
  image?: string;
  fallbackIcon?: string;
  description: string;
  searchKeywords: string[];
  popularityScore: number;
  frequentlyBoughtWith?: string[];
}

export interface StoreProduct {
  id: string;
  storeId: string;
  productId: string;
  sellingPrice: number;
  purchaseCost: number;
  isAvailable: boolean;
  isArchived?: boolean;
  isFreshArrival?: boolean;
  freshArrivalPublishedAt?: string;
}

export interface StoreInventory {
  storeId: string;
  productId: string;
  stockQty: number;
  minStockThreshold: number;
  lastUpdatedAt: string;
}

/**
 * Merged view of a Product for a specific Store (used by UI components).
 */
export interface ResolvedStoreProduct extends Product {
  storeId: string;
  storeName: string;
  price: number;
  purchaseCost: number;
  stockQty: number;
  minStockThreshold: number;
  isAvailable: boolean;
  isArchived?: boolean;
  isFreshArrival?: boolean;
  freshArrivalPublishedAt?: string;
  badgeText?: string;
  badgeVariant?: "fresh" | "accent";
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface Cart {
  items: CartItem[];
  selectedStoreId: string;
  splitPlanAccepted: boolean;
}

export type OrderStatus =
  | "new"
  | "preparing"
  | "ready"
  | "collected"
  | "cancelled";

export type PaymentMethod = "upi" | "cash";

export type FulfillmentType = "pickup" | "delivery";

export type PickupSlot = "In 20 mins" | "5:00 – 6:00 PM" | "7:00 – 8:00 PM";

export interface OrderItem {
  productId: string;
  name: string;
  packSize: string;
  quantity: number;
  unitPrice: number;
  mrp: number;
}

export interface StoreOrder {
  id: string; // e.g. "AB-1046"
  storeId: string;
  storeName: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddressLabel?: string;
  pickupSlot: PickupSlot;
  paymentMethod: PaymentMethod;
  paymentLabel: string;
  status: OrderStatus;
  createdAtLabel: string;
  estimatedReadyLabel: string;
  counterShelf?: string;
  items: OrderItem[];
  subtotalMrp: number;
  discount: number;
  deliveryFee: number;
  total: number;
  stockRestored?: boolean;
  splitGroupId?: string;
}

export type StockMovementType = "stock-in" | "stock-out" | "wastage" | "order";

export interface StockMovement {
  id: string;
  storeId: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantityDelta: number;
  unitLabel: string;
  note: string;
  timestampLabel: string;
}

export interface AuthSession {
  role: UserRole | null;
  customerId: string | null;
  retailerId: string | null;
  shopId: string | null;
  rememberMe: boolean;
}

export interface StoreBasketComparison {
  store: Store;
  availableItems: {
    product: Product;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  unavailableItems: {
    product: Product;
    quantity: number;
  }[];
  itemsTotal: number;
  deliveryFee: number;
  pickupTotal: number;
  deliveryTotal: number | null;
  canFulfillAll: boolean;
  savingsVsHighest: number;
  badges: ("Cheapest Basket" | "Nearest Store" | "Best Overall Match")[];
}

export interface SplitBasketSuggestion {
  allocations: {
    store: Store;
    items: {
      product: Product;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }[];
    itemsSubtotal: number;
    fulfillmentLabel: string;
    charge: number;
  }[];
  combinedItemCost: number;
  combinedCharges: number;
  finalCombinedCost: number;
  savingsVsBestSingle: number;
}

export interface ShoppingListItem {
  productId: string;
  quantity: number;
}

export interface ShoppingList {
  id: string;
  name: string;
  items: ShoppingListItem[];
  updatedAtLabel: string;
}

export interface NotificationItem {
  id: string;
  role: UserRole;
  title: string;
  message: string;
  type: "order" | "stock" | "offer" | "price-drop" | "system";
  timestampLabel: string;
  read: boolean;
  href?: string;
}

export interface StoreReview {
  id: string;
  storeId: string;
  customerName: string;
  rating: number;
  comment: string;
  dateLabel: string;
  verifiedPurchase: boolean;
}
