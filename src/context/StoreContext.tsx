"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { AuthenticatedAccount } from "@/lib/auth/types";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  compareBasketAcrossStores,
  computeSplitBasketSuggestion,
  INITIAL_CART,
  INITIAL_CATEGORIES,
  INITIAL_CUSTOMERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_RETAILERS,
  INITIAL_SHOPPING_LISTS,
  INITIAL_STOCK_MOVEMENTS,
  INITIAL_STORES,
  INITIAL_STORE_INVENTORY,
  INITIAL_STORE_PRODUCTS,
  INITIAL_STORE_REVIEWS,
} from "@/data/mockData";
import {
  ApplicationStatus,
  AuthSession,
  BusinessType,
  Cart,
  Category,
  Customer,
  CustomerAddress,
  FulfillmentType,
  GeoLocationInfo,
  LanguageMode,
  NotificationItem,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PickupSlot,
  Product,
  ResolvedStoreProduct,
  Retailer,
  ShoppingList,
  ShopPhoto,
  SplitBasketSuggestion,
  StockMovement,
  StockMovementType,
  Store,
  StoreBasketComparison,
  StoreInventory,
  StoreOrder,
  StoreProduct,
  StoreReview,
  UnitType,
  UserRole,
} from "@/types";

const STORAGE_KEY = "apna-bazaar-marketplace-v2";

interface PersistedState {
  session: AuthSession;
  customers: Customer[];
  retailers: Retailer[];
  stores: Store[];
  products: Product[];
  storeProducts: StoreProduct[];
  storeInventory: StoreInventory[];
  cart: Cart;
  orders: StoreOrder[];
  stockMovements: StockMovement[];
  recentlyViewedIds: string[];
  shoppingLists: ShoppingList[];
  priceAlertProductIds: string[];
  notifications: NotificationItem[];
  storeReviews: StoreReview[];
  lastOrderNumber: number;
  lastCustomerNumber: number;
  lastRetailerNumber: number;
  lastShopNumber: number;
}

export interface CartTotals {
  itemCount: number;
  subtotalMrp: number;
  discount: number;
  deliveryFee: number;
  total: number;
  detailedItems: {
    product: ResolvedStoreProduct;
    quantity: number;
    lineMrp: number;
    lineTotal: number;
  }[];
}

export interface CustomerRegistrationPayload {
  fullName: string;
  mobile: string;
  email?: string;
  address: Omit<CustomerAddress, "id" | "isDefault">;
  location?: GeoLocationInfo;
}

export interface RetailerRegistrationPayload {
  ownerName: string;
  mobile: string;
  email: string;
  alternatePhone?: string;
  shopName: string;
  shopDescription: string;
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
  };
  coordinates: { lat: number; lng: number };
  logoUrl?: string;
  photos: ShopPhoto[];
  gstin?: string;
  businessRegNumber?: string;
  pan?: string;
  businessType: BusinessType;
  fssaiNumber?: string;
  operatingHours: string;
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
  pickupAvailable: boolean;
}

interface StoreContextValue {
  isHydrated: boolean;
  session: AuthSession;
  activeCustomer: Customer;
  activeRetailer: Retailer | null;
  activeRetailerStore: Store | null;
  customers: Customer[];
  retailers: Retailer[];
  stores: Store[];
  approvedStores: Store[];
  categories: Category[];
  canonicalProducts: Product[];
  storeProducts: StoreProduct[];
  storeInventory: StoreInventory[];

  // Resolved product helpers
  products: ResolvedStoreProduct[];
  ownerProducts: ResolvedStoreProduct[];
  getStoreProducts: (storeId: string) => ResolvedStoreProduct[];
  getProductOffersAcrossStores: (productId: string) => {
    store: Store;
    price: number;
    stockQty: number;
    isAvailable: boolean;
  }[];

  // Cart & Comparison
  cart: Cart;
  selectedStore: Store;
  cartTotals: CartTotals;
  basketComparisons: StoreBasketComparison[];
  splitBasketSuggestion: SplitBasketSuggestion | null;

  // Orders & Stock
  orders: StoreOrder[];
  customerOrders: StoreOrder[];
  ownerOrders: StoreOrder[];
  stockMovements: StockMovement[];

  // Settings & UI state
  storeSettings: Store;
  customerProfile: {
    id: string;
    name: string;
    initials: string;
    phone: string;
    email?: string;
    neighbourhood: string;
    preferredLanguage: LanguageMode;
    savedProductIds: string[];
    favouriteStoreIds: string[];
    addresses: CustomerAddress[];
    location?: GeoLocationInfo;
  };
  ownerAuthenticated: boolean;
  language: LanguageMode;
  voiceModalOpen: boolean;
  setVoiceModalOpen: (open: boolean) => void;
  setLanguage: (lang: LanguageMode) => void;
  toggleLanguage: () => void;

  // Auth Actions
  authenticatedAccount: AuthenticatedAccount | null;
  syncAuthenticatedAccount: (
    account: AuthenticatedAccount | null,
    preferredRole?: UserRole
  ) => void;
  loginCustomer: (identifier: string, rememberMe?: boolean) => Customer;
  registerCustomer: (payload: CustomerRegistrationPayload) => Customer;
  loginRetailer: (identifier: string, rememberMe?: boolean) => Retailer | null;
  registerRetailer: (
    payload: RetailerRegistrationPayload
  ) => { retailer: Retailer; store: Store };
  logout: () => void;

  // Customer Actions
  setCustomerLocation: (loc: GeoLocationInfo) => void;
  addCustomerAddress: (
    addr: Omit<CustomerAddress, "id">,
    makeDefault?: boolean
  ) => void;
  setDefaultAddress: (addressId: string) => void;
  removeCustomerAddress: (addressId: string) => void;
  toggleFavouriteStore: (storeId: string) => void;
  toggleSavedProduct: (productId: string) => void;

  // Cart Actions
  getCartQuantity: (productId: string) => number;
  addToCart: (productId: string, qty?: number, storeId?: string) => void;
  setCartQuantity: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  selectCartStore: (storeId: string) => void;
  setSplitPlanAccepted: (accepted: boolean) => void;
  reorderFromOrder: (orderId: string) => void;

  // Order Placement
  placeOrder: (input: {
    customerName: string;
    customerPhone: string;
    fulfillmentType: FulfillmentType;
    deliveryAddressLabel?: string;
    pickupSlot: PickupSlot;
    paymentMethod: PaymentMethod;
  }) => StoreOrder[];

  // Owner Actions (strictly scoped to activeRetailerStore)
  loginOwner: (identifier: string) => void;
  logoutOwner: () => void;
  updateOrderStatus: (orderId: string, nextStatus: OrderStatus) => void;
  addProduct: (input: {
    name: string;
    brand: string;
    category: Exclude<Product["category"], never>;
    categoryLabel: string;
    description: string;
    price: number;
    purchaseCost: number;
    stockQty: number;
    minStockThreshold: number;
    unit: UnitType;
    packSize: string;
    image?: string;
    isAvailable: boolean;
  }) => ResolvedStoreProduct | null;
  updateProduct: (id: string, patch: Partial<ResolvedStoreProduct>) => void;
  toggleProductAvailability: (id: string) => void;
  archiveProduct: (id: string) => void;
  publishFreshArrival: (input: {
    name: string;
    price: number;
    stockQty: number;
    image?: string;
  }) => ResolvedStoreProduct | null;
  adjustStock: (input: {
    productId: string;
    type: Exclude<StockMovementType, "order">;
    quantity: number;
    note?: string;
  }) => void;
  updateStoreSettings: (patch: Partial<Store>) => void;
  toggleStoreOpen: () => void;

  // Splash, Discovery, Lists, Alerts, Notifications & Reviews
  pendingSplash: { role: UserRole } | null;
  dismissSplash: () => void;
  recentlyViewedIds: string[];
  trackRecentlyViewed: (productId: string) => void;
  getSimilarAlternatives: (productId: string) => ResolvedStoreProduct[];
  shoppingLists: ShoppingList[];
  createShoppingList: (name: string, productIds?: { productId: string; quantity: number }[]) => ShoppingList;
  renameShoppingList: (listId: string, name: string) => void;
  addProductToList: (listId: string, productId: string, quantity?: number) => void;
  removeProductFromList: (listId: string, productId: string) => void;
  deleteShoppingList: (listId: string) => void;
  applyShoppingListToCart: (listId: string) => void;
  priceAlertProductIds: string[];
  togglePriceAlert: (productId: string) => void;
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (role: UserRole) => void;
  storeReviews: StoreReview[];
  getStoreReviews: (storeId: string) => StoreReview[];
  addStoreReview: (storeId: string, rating: number, comment: string) => void;

  // Prototype Admin / Approval Simulator
  updateRetailerApprovalStatus: (
    shopId: string,
    status: ApplicationStatus,
    note?: string
  ) => void;
  resubmitRetailerApplication: (shopId: string, correctionNote: string) => void;
  resetDemoData: () => void;
}

const DEFAULT_PERSISTED: PersistedState = {
  session: {
    role: null,
    customerId: null,
    retailerId: null,
    shopId: null,
    rememberMe: false,
  },
  customers: INITIAL_CUSTOMERS,
  retailers: INITIAL_RETAILERS,
  stores: INITIAL_STORES,
  products: INITIAL_PRODUCTS,
  storeProducts: INITIAL_STORE_PRODUCTS,
  storeInventory: INITIAL_STORE_INVENTORY,
  cart: INITIAL_CART,
  orders: INITIAL_ORDERS,
  stockMovements: INITIAL_STOCK_MOVEMENTS,
  recentlyViewedIds: ["prod-basmati-rice", "prod-toor-dal", "prod-tomatoes"],
  shoppingLists: INITIAL_SHOPPING_LISTS,
  priceAlertProductIds: ["prod-mustard-oil"],
  notifications: INITIAL_NOTIFICATIONS,
  storeReviews: INITIAL_STORE_REVIEWS,
  lastOrderNumber: 1046,
  lastCustomerNumber: 100001,
  lastRetailerNumber: 100005,
  lastShopNumber: 100005,
};

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `item-${Date.now()}`
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(DEFAULT_PERSISTED);
  const [authenticatedAccount, setAuthenticatedAccount] =
    useState<AuthenticatedAccount | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [pendingSplash, setPendingSplash] = useState<{ role: UserRole } | null>(null);

  const dismissSplash = useCallback(() => {
    setPendingSplash(null);
  }, []);

  // Never trust localStorage `session` as an authentication boundary when Supabase Auth is active.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          setState((prev) => ({
            ...prev,
            session: isSupabaseConfigured()
              ? prev.session
              : (parsed.session ?? prev.session),
            customers: parsed.customers ?? prev.customers,
            retailers: parsed.retailers ?? prev.retailers,
            stores: parsed.stores ?? prev.stores,
            products: parsed.products ?? prev.products,
            storeProducts: parsed.storeProducts ?? prev.storeProducts,
            storeInventory: parsed.storeInventory ?? prev.storeInventory,
            cart: parsed.cart ?? prev.cart,
            orders: parsed.orders ?? prev.orders,
            stockMovements: parsed.stockMovements ?? prev.stockMovements,
            recentlyViewedIds:
              parsed.recentlyViewedIds ?? prev.recentlyViewedIds,
            shoppingLists: parsed.shoppingLists ?? prev.shoppingLists,
            priceAlertProductIds:
              parsed.priceAlertProductIds ?? prev.priceAlertProductIds,
            notifications: parsed.notifications ?? prev.notifications,
            storeReviews: parsed.storeReviews ?? prev.storeReviews,
            lastOrderNumber: parsed.lastOrderNumber ?? prev.lastOrderNumber,
            lastCustomerNumber:
              parsed.lastCustomerNumber ?? prev.lastCustomerNumber,
            lastRetailerNumber:
              parsed.lastRetailerNumber ?? prev.lastRetailerNumber,
            lastShopNumber: parsed.lastShopNumber ?? prev.lastShopNumber,
          }));
        }
      } catch {
        // Ignore invalid localStorage state
      } finally {
        setIsHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Persist to localStorage (no passwords or plaintext OTPs ever enter state)
  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, isHydrated]);

  const approvedStores = useMemo(
    () => state.stores.filter((s) => s.approvalStatus === "Approved"),
    [state.stores]
  );

  const activeCustomer = useMemo(() => {
    if (state.session.customerId) {
      const found = state.customers.find(
        (c) => c.id === state.session.customerId
      );
      if (found) return found;
    }
    return state.customers[0];
  }, [state.customers, state.session.customerId]);

  const activeRetailer = useMemo(() => {
    if (state.session.role !== "retailer" || !state.session.retailerId) {
      return null;
    }
    return (
      state.retailers.find((r) => r.id === state.session.retailerId) ?? null
    );
  }, [state.retailers, state.session.retailerId, state.session.role]);

  const activeRetailerStore = useMemo(() => {
    if (!activeRetailer) return null;
    return state.stores.find((s) => s.id === activeRetailer.shopId) ?? null;
  }, [activeRetailer, state.stores]);

  const selectedStore = useMemo(() => {
    return (
      approvedStores.find((s) => s.id === state.cart.selectedStoreId) ??
      approvedStores[0] ??
      state.stores[0]
    );
  }, [approvedStores, state.cart.selectedStoreId, state.stores]);

  const getStoreProducts = useCallback(
    (storeId: string): ResolvedStoreProduct[] => {
      const store = state.stores.find((s) => s.id === storeId);
      if (!store) return [];

      const spList = state.storeProducts.filter((sp) => sp.storeId === storeId);
      const resolved: ResolvedStoreProduct[] = [];

      for (const spItem of spList) {
        const product = state.products.find((p) => p.id === spItem.productId);
        if (!product) continue;
        const inv = state.storeInventory.find(
          (i) => i.storeId === storeId && i.productId === spItem.productId
        );
        const savings =
          product.mrp && product.mrp > spItem.sellingPrice
            ? product.mrp - spItem.sellingPrice
            : 0;

        resolved.push({
          ...product,
          storeId,
          storeName: store.name,
          price: spItem.sellingPrice,
          purchaseCost: spItem.purchaseCost,
          stockQty: inv?.stockQty ?? 0,
          minStockThreshold: inv?.minStockThreshold ?? 5,
          isAvailable: spItem.isAvailable,
          isArchived: spItem.isArchived,
          isFreshArrival: spItem.isFreshArrival,
          freshArrivalPublishedAt: spItem.freshArrivalPublishedAt,
          badgeText: spItem.isFreshArrival
            ? "Fresh today"
            : savings > 0
              ? `Save ₹${savings}`
              : undefined,
          badgeVariant: spItem.isFreshArrival
            ? "fresh"
            : savings > 0
              ? "accent"
              : undefined,
        });
      }

      return resolved;
    },
    [state.products, state.storeInventory, state.storeProducts, state.stores]
  );

  // Customer storefront products: resolves prices for selectedStore, or falls back to best approved store if store doesn't carry the SKU
  const products = useMemo<ResolvedStoreProduct[]>(() => {
    const selectedMap = new Map(
      getStoreProducts(selectedStore.id).map((p) => [p.id, p])
    );

    const list: ResolvedStoreProduct[] = [];
    for (const base of state.products) {
      const fromSelected = selectedMap.get(base.id);
      if (fromSelected) {
        list.push(fromSelected);
        continue;
      }
      // Fallback: find any approved store offering this product (for general discovery!)
      let bestStoreProduct: ResolvedStoreProduct | null = null;
      for (const st of approvedStores) {
        const candidate = getStoreProducts(st.id).find((x) => x.id === base.id);
        if (candidate && !candidate.isArchived) {
          if (!bestStoreProduct || candidate.price < bestStoreProduct.price) {
            bestStoreProduct = candidate;
          }
        }
      }
      if (bestStoreProduct) {
        list.push(bestStoreProduct);
      }
    }
    return list;
  }, [approvedStores, getStoreProducts, selectedStore.id, state.products]);

  const ownerProducts = useMemo<ResolvedStoreProduct[]>(() => {
    const shopId = activeRetailerStore?.id;
    if (!shopId) return [];
    return getStoreProducts(shopId);
  }, [activeRetailerStore?.id, getStoreProducts]);

  const getProductOffersAcrossStores = useCallback(
    (productId: string) => {
      const offers: {
        store: Store;
        price: number;
        stockQty: number;
        isAvailable: boolean;
      }[] = [];

      for (const store of approvedStores) {
        const spItem = state.storeProducts.find(
          (sp) =>
            sp.storeId === store.id &&
            sp.productId === productId &&
            !sp.isArchived
        );
        if (!spItem) continue;
        const invItem = state.storeInventory.find(
          (inv) => inv.storeId === store.id && inv.productId === productId
        );
        offers.push({
          store,
          price: spItem.sellingPrice,
          stockQty: invItem?.stockQty ?? 0,
          isAvailable: spItem.isAvailable,
        });
      }

      return offers.sort((a, b) => a.price - b.price);
    },
    [approvedStores, state.storeInventory, state.storeProducts]
  );

  const basketComparisons = useMemo<StoreBasketComparison[]>(() => {
    const resolvedItems = state.cart.items
      .map((ci) => {
        const product = state.products.find((p) => p.id === ci.productId);
        if (!product || ci.quantity <= 0) return null;
        return { product, quantity: ci.quantity };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return compareBasketAcrossStores({
      cartItems: resolvedItems,
      stores: state.stores,
      storeProducts: state.storeProducts,
      storeInventory: state.storeInventory,
    });
  }, [state.cart.items, state.products, state.storeInventory, state.storeProducts, state.stores]);

  const splitBasketSuggestion = useMemo<SplitBasketSuggestion | null>(() => {
    const resolvedItems = state.cart.items
      .map((ci) => {
        const product = state.products.find((p) => p.id === ci.productId);
        if (!product || ci.quantity <= 0) return null;
        return { product, quantity: ci.quantity };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const completeSingles = basketComparisons.filter((c) => c.canFulfillAll);
    const bestSingleCompleteTotal =
      completeSingles.length > 0
        ? Math.min(...completeSingles.map((c) => c.pickupTotal))
        : null;

    return computeSplitBasketSuggestion({
      cartItems: resolvedItems,
      stores: state.stores,
      storeProducts: state.storeProducts,
      storeInventory: state.storeInventory,
      bestSingleCompleteTotal,
    });
  }, [
    basketComparisons,
    state.cart.items,
    state.products,
    state.storeInventory,
    state.storeProducts,
    state.stores,
  ]);

  const cartTotals = useMemo<CartTotals>(() => {
    const detailedItems: CartTotals["detailedItems"] = [];
    let itemCount = 0;
    let subtotalMrp = 0;
    let total = 0;

    for (const ci of state.cart.items) {
      const product = products.find(
        (p) => p.id === ci.productId && !p.isArchived
      );
      if (!product || ci.quantity <= 0) continue;
      const qty = Math.max(1, Math.floor(ci.quantity));
      const unitMrp =
        product.mrp && product.mrp > product.price ? product.mrp : product.price;
      const lineMrp = unitMrp * qty;
      const lineTotal = product.price * qty;
      detailedItems.push({
        product,
        quantity: qty,
        lineMrp,
        lineTotal,
      });
      itemCount += qty;
      subtotalMrp += lineMrp;
      total += lineTotal;
    }

    return {
      itemCount,
      subtotalMrp,
      discount: Math.max(0, subtotalMrp - total),
      deliveryFee: 0,
      total,
      detailedItems,
    };
  }, [products, state.cart.items]);

  const customerOrders = useMemo(
    () =>
      state.orders.filter(
        (o) =>
          o.customerId === activeCustomer.id ||
          o.customerName.toLowerCase() === activeCustomer.fullName.toLowerCase()
      ),
    [activeCustomer.fullName, activeCustomer.id, state.orders]
  );

  const ownerOrders = useMemo(() => {
    if (!activeRetailerStore) return [];
    return state.orders.filter((o) => o.storeId === activeRetailerStore.id);
  }, [activeRetailerStore, state.orders]);

  const scopedStockMovements = useMemo(() => {
    if (!activeRetailerStore) return [];
    return state.stockMovements.filter(
      (m) => m.storeId === activeRetailerStore.id
    );
  }, [activeRetailerStore, state.stockMovements]);

  const storeSettings = activeRetailerStore ?? selectedStore;

  const customerProfile = useMemo(() => {
    const defaultAddr =
      activeCustomer.addresses.find((a) => a.isDefault) ??
      activeCustomer.addresses[0];
    return {
      id: activeCustomer.id,
      name: activeCustomer.fullName,
      initials: activeCustomer.initials,
      phone: activeCustomer.mobile,
      email: activeCustomer.email,
      neighbourhood:
        activeCustomer.location?.area ??
        defaultAddr?.area ??
        "Indiranagar",
      preferredLanguage: activeCustomer.preferredLanguage,
      savedProductIds: activeCustomer.savedProductIds,
      favouriteStoreIds: activeCustomer.favouriteStoreIds,
      addresses: activeCustomer.addresses,
      location: activeCustomer.location,
    };
  }, [activeCustomer]);

  // --- Auth Actions ---

  const loginCustomer = useCallback(
    (identifier: string, rememberMe = true): Customer => {
      const clean = identifier.trim().toLowerCase();
      const cleanDigits = clean.replace(/\D/g, "").slice(-10);

      let matched = state.customers.find(
        (c) =>
          (c.email && c.email.toLowerCase() === clean) ||
          c.mobile.replace(/\D/g, "").slice(-10) === cleanDigits
      );

      if (!matched) {
        // Create a returning customer record if identifier isn't seeded yet, preserving ID stability thereafter
        const nextNum = state.lastCustomerNumber + 1;
        const id = `AB-CUS-${nextNum}`;
        const isEmail = clean.includes("@");
        const displayName = isEmail
          ? clean.split("@")[0].replace(/[._-]+/g, " ")
          : "Apna Customer";
        const formattedName = displayName
          .split(" ")
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
          .join(" ");

        matched = {
          id,
          fullName: formattedName || "Apna Customer",
          initials: getInitials(formattedName || "Apna Customer"),
          mobile: isEmail ? "+91 98000 00000" : identifier.trim(),
          email: isEmail ? identifier.trim() : undefined,
          preferredLanguage: "en",
          addresses: [],
          location: {
            label: "Indiranagar, Bengaluru 560038",
            city: "Bengaluru",
            area: "Indiranagar",
            pinCode: "560038",
            source: "manual",
          },
          favouriteStoreIds: ["AB-SHOP-100001"],
          savedProductIds: [],
          createdAtLabel: "Today",
        };

        setState((prev) => ({
          ...prev,
          customers: [...prev.customers, matched!],
          lastCustomerNumber: nextNum,
          session: {
            role: "customer",
            customerId: matched!.id,
            retailerId: null,
            shopId: null,
            rememberMe,
          },
        }));
        setPendingSplash({ role: "customer" });
        return matched;
      }

      setState((prev) => ({
        ...prev,
        session: {
          role: "customer",
          customerId: matched!.id,
          retailerId: null,
          shopId: null,
          rememberMe,
        },
      }));
      setPendingSplash({ role: "customer" });
      return matched;
    },
    [state.customers, state.lastCustomerNumber]
  );

  const registerCustomer = useCallback(
    (payload: CustomerRegistrationPayload): Customer => {
      const nextNum = state.lastCustomerNumber + 1;
      const id = `AB-CUS-${nextNum}`;
      const newAddress: CustomerAddress = {
        ...payload.address,
        id: `addr-${Date.now()}`,
        isDefault: true,
      };
      const customer: Customer = {
        id,
        fullName: payload.fullName.trim(),
        initials: getInitials(payload.fullName),
        mobile: payload.mobile.trim(),
        email: payload.email?.trim() || undefined,
        preferredLanguage: "en",
        addresses: [newAddress],
        location: payload.location ?? {
          label: `${payload.address.area}, ${payload.address.city} ${payload.address.pinCode}`,
          city: payload.address.city,
          area: payload.address.area,
          pinCode: payload.address.pinCode,
          source: "manual",
        },
        favouriteStoreIds: [],
        savedProductIds: [],
        createdAtLabel: "Today",
      };

      setState((prev) => ({
        ...prev,
        customers: [...prev.customers, customer],
        lastCustomerNumber: nextNum,
        session: {
          role: "customer",
          customerId: customer.id,
          retailerId: null,
          shopId: null,
          rememberMe: true,
        },
      }));
      setPendingSplash({ role: "customer" });

      return customer;
    },
    [state.lastCustomerNumber]
  );

  const loginRetailer = useCallback(
    (identifier: string, rememberMe = true): Retailer | null => {
      const clean = identifier.trim().toLowerCase();
      const cleanDigits = clean.replace(/\D/g, "").slice(-10);

      const matched =
        state.retailers.find(
          (r) =>
            r.email.toLowerCase() === clean ||
            r.mobile.replace(/\D/g, "").slice(-10) === cleanDigits ||
            r.id.toLowerCase() === clean ||
            r.shopId.toLowerCase() === clean
        ) ?? null;

      if (!matched) {
        return null;
      }

      setState((prev) => ({
        ...prev,
        session: {
          role: "retailer",
          customerId: null,
          retailerId: matched.id,
          shopId: matched.shopId,
          rememberMe,
        },
      }));
      setPendingSplash({ role: "retailer" });

      return matched;
    },
    [state.retailers]
  );

  const registerRetailer = useCallback(
    (payload: RetailerRegistrationPayload) => {
      const nextRetNum = state.lastRetailerNumber + 1;
      const nextShopNum = state.lastShopNumber + 1;
      const retailerId = `AB-RET-${nextRetNum}`;
      const shopId = `AB-SHOP-${nextShopNum}`;

      const retailer: Retailer = {
        id: retailerId,
        shopId,
        ownerName: payload.ownerName.trim(),
        mobile: payload.mobile.trim(),
        email: payload.email.trim(),
        alternatePhone: payload.alternatePhone?.trim() || undefined,
        applicationStatus: "Pending Verification",
        submittedAtLabel: "Today",
      };

      const formattedAddress = [
        payload.address.shopNumber,
        payload.address.street,
        payload.address.locality,
        payload.address.area,
        payload.address.city,
        payload.address.state,
        payload.address.pinCode,
      ]
        .filter(Boolean)
        .join(", ");

      const store: Store = {
        id: shopId,
        retailerId,
        name: payload.shopName.trim(),
        shortName: `${payload.shopName.trim()}, ${payload.address.area}`,
        description: payload.shopDescription.trim(),
        shopTypes: payload.shopTypes,
        establishedYear: payload.establishedYear?.trim() || undefined,
        contactPhone: payload.contactPhone.trim(),
        contactEmail: payload.contactEmail?.trim() || undefined,
        address: {
          ...payload.address,
          formatted: formattedAddress,
        },
        coordinates: payload.coordinates,
        logoUrl: payload.logoUrl,
        photos: payload.photos,
        legalInfo: {
          gstin: payload.gstin?.trim() || undefined,
          businessRegNumber: payload.businessRegNumber?.trim() || undefined,
          pan: payload.pan?.trim() || undefined,
          businessType: payload.businessType,
          fssaiNumber: payload.fssaiNumber?.trim() || undefined,
          operatingHours: payload.operatingHours.trim() || "8:00 AM – 9:30 PM",
        },
        offeredCategories: payload.offeredCategories,
        services: payload.services,
        minOrderAmount: payload.minOrderAmount,
        deliveryRadiusKm: payload.deliveryRadiusKm,
        deliveryCharge: payload.deliveryCharge,
        pickupAvailable: payload.pickupAvailable,
        isOpen: true,
        openingTime: "8:00 AM",
        closingTime: "9:30 PM",
        defaultPrepTime: "15–20 mins",
        estimatedDeliveryLabel: payload.services.homeDelivery
          ? "30–45 mins"
          : undefined,
        distanceKm: 0.7,
        approvalStatus: "Pending Verification",
        dashboardLanguage: "English",
        smsOrderAlert: true,
        morningStockSummary: true,
        isMockSeed: false,
      };

      setState((prev) => ({
        ...prev,
        retailers: [...prev.retailers, retailer],
        stores: [...prev.stores, store],
        lastRetailerNumber: nextRetNum,
        lastShopNumber: nextShopNum,
        session: {
          role: "retailer",
          customerId: null,
          retailerId,
          shopId,
          rememberMe: true,
        },
      }));

      return { retailer, store };
    },
    [state.lastRetailerNumber, state.lastShopNumber]
  );

  const syncAuthenticatedAccount = useCallback(
    (account: AuthenticatedAccount | null, preferredRole?: UserRole) => {
      setAuthenticatedAccount(account);
      if (!account) {
        setState((prev) => ({
          ...prev,
          session: {
            role: null,
            customerId: null,
            retailerId: null,
            shopId: null,
            rememberMe: false,
          },
        }));
        return;
      }

      const activeRole: UserRole | null =
        preferredRole && account.roles.includes(preferredRole)
          ? preferredRole
          : account.roles.includes("retailer") && !account.roles.includes("customer")
            ? "retailer"
            : account.roles.includes("customer")
              ? "customer"
              : account.roles.includes("retailer")
                ? "retailer"
                : null;

      setState((prev) => {
        let nextCustomers = prev.customers;
        let customerId: string | null = null;
        if (account.customer) {
          customerId = account.customer.customerCode;
          const exists = prev.customers.some((c) => c.id === customerId);
          if (!exists) {
            const newCustomer: Customer = {
              id: customerId,
              fullName: account.customer.fullName,
              initials: getInitials(account.customer.fullName),
              mobile: account.phone ?? "",
              email: account.email ?? undefined,
              preferredLanguage: "en",
              addresses: [],
              location: account.customer.locationLabel
                ? {
                    label: account.customer.locationLabel,
                    area: account.customer.locationArea ?? "",
                    city: account.customer.locationCity ?? "",
                    pinCode: account.customer.locationPin ?? "",
                    source: "manual",
                  }
                : undefined,
              favouriteStoreIds: [],
              savedProductIds: [],
              createdAtLabel: "Verified account",
            };
            nextCustomers = [newCustomer, ...prev.customers];
          }
        }

        let nextRetailers = prev.retailers;
        let nextStores = prev.stores;
        let retailerId: string | null = null;
        let shopId: string | null = null;
        if (account.retailer) {
          retailerId = account.retailer.retailerCode;
          const firstStore = account.retailer.stores[0];
          shopId = firstStore?.storeCode ?? null;
          const statusLabelMap = {
            PENDING_VERIFICATION: "Pending Verification",
            UNDER_REVIEW: "Under Review",
            APPROVED: "Approved",
            REJECTED: "Rejected",
            ADDITIONAL_INFO_REQUIRED: "Additional Information Required",
          } as const;
          if (!prev.retailers.some((r) => r.id === retailerId) && shopId) {
            nextRetailers = [
              {
                id: retailerId,
                shopId,
                ownerName: account.retailer.ownerName,
                mobile: account.phone ?? "",
                email: account.email ?? "",
                applicationStatus: statusLabelMap[account.retailer.applicationStatus],
                submittedAtLabel: "Verified account",
              },
              ...prev.retailers,
            ];
          }
          if (firstStore && !prev.stores.some((s) => s.id === firstStore.storeCode)) {
            nextStores = [
              {
                ...prev.stores[0],
                id: firstStore.storeCode,
                retailerId,
                name: firstStore.name,
                shortName: firstStore.name.split(" ").slice(0, 2).join(" "),
                approvalStatus: statusLabelMap[firstStore.approvalStatus],
                isOpen: firstStore.isOpen,
                isMockSeed: false,
              },
              ...prev.stores,
            ];
          }
        }

        return {
          ...prev,
          customers: nextCustomers,
          retailers: nextRetailers,
          stores: nextStores,
          session: {
            role: activeRole,
            customerId: activeRole === "customer" ? customerId : null,
            retailerId: activeRole === "retailer" ? retailerId : null,
            shopId: activeRole === "retailer" ? shopId : null,
            rememberMe: true,
          },
        };
      });
    },
    []
  );

  // Hydrate server-verified Supabase Auth session on client mount
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (res) => {
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as {
            authenticated?: boolean;
            account?: AuthenticatedAccount | null;
          };
          if (data.authenticated && data.account) {
            syncAuthenticatedAccount(data.account);
            return;
          }
        }
        syncAuthenticatedAccount(null);
      })
      .catch(() => {
        if (active) syncAuthenticatedAccount(null);
      });
    return () => {
      active = false;
    };
  }, [syncAuthenticatedAccount]);

  const logout = useCallback(() => {
    setAuthenticatedAccount(null);
    setState((prev) => ({
      ...prev,
      session: {
        role: null,
        customerId: null,
        retailerId: null,
        shopId: null,
        rememberMe: false,
      },
    }));
    if (isSupabaseConfigured()) {
      void fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        keepalive: true,
      }).catch(() => undefined);
      try {
        const supabase = createSupabaseBrowserClient();
        void supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      } catch {
        // Ignore client cleanup errors if public env missing
      }
    }
  }, []);

  // --- Customer Actions ---

  const setCustomerLocation = useCallback(
    (loc: GeoLocationInfo) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === activeCustomer.id ? { ...c, location: loc } : c
        ),
      }));
    },
    [activeCustomer.id]
  );

  const addCustomerAddress = useCallback(
    (addr: Omit<CustomerAddress, "id">, makeDefault = false) => {
      const created: CustomerAddress = {
        ...addr,
        id: `addr-${Date.now()}`,
        isDefault: makeDefault || activeCustomer.addresses.length === 0,
      };
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => {
          if (c.id !== activeCustomer.id) return c;
          const base = created.isDefault
            ? c.addresses.map((a) => ({ ...a, isDefault: false }))
            : c.addresses;
          return { ...c, addresses: [...base, created] };
        }),
      }));
    },
    [activeCustomer.addresses.length, activeCustomer.id]
  );

  const setDefaultAddress = useCallback(
    (addressId: string) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === activeCustomer.id
            ? {
                ...c,
                addresses: c.addresses.map((a) => ({
                  ...a,
                  isDefault: a.id === addressId,
                })),
              }
            : c
        ),
      }));
    },
    [activeCustomer.id]
  );

  const removeCustomerAddress = useCallback(
    (addressId: string) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => {
          if (c.id !== activeCustomer.id) return c;
          const filtered = c.addresses.filter((a) => a.id !== addressId);
          if (filtered.length > 0 && !filtered.some((a) => a.isDefault)) {
            filtered[0] = { ...filtered[0], isDefault: true };
          }
          return { ...c, addresses: filtered };
        }),
      }));
    },
    [activeCustomer.id]
  );

  const toggleFavouriteStore = useCallback(
    (storeId: string) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => {
          if (c.id !== activeCustomer.id) return c;
          const exists = c.favouriteStoreIds.includes(storeId);
          return {
            ...c,
            favouriteStoreIds: exists
              ? c.favouriteStoreIds.filter((id) => id !== storeId)
              : [...c.favouriteStoreIds, storeId],
          };
        }),
      }));
    },
    [activeCustomer.id]
  );

  const toggleSavedProduct = useCallback(
    (productId: string) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => {
          if (c.id !== activeCustomer.id) return c;
          const exists = c.savedProductIds.includes(productId);
          return {
            ...c,
            savedProductIds: exists
              ? c.savedProductIds.filter((id) => id !== productId)
              : [...c.savedProductIds, productId],
          };
        }),
      }));
    },
    [activeCustomer.id]
  );

  const setLanguage = useCallback(
    (lang: LanguageMode) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === activeCustomer.id ? { ...c, preferredLanguage: lang } : c
        ),
      }));
    },
    [activeCustomer.id]
  );

  const toggleLanguage = useCallback(() => {
    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => {
        if (c.id !== activeCustomer.id) return c;
        const next: LanguageMode =
          c.preferredLanguage === "en"
            ? "hi"
            : c.preferredLanguage === "hi"
              ? "hinglish"
              : "en";
        return { ...c, preferredLanguage: next };
      }),
    }));
  }, [activeCustomer.id]);

  // --- Cart Actions ---

  const getCartQuantity = useCallback(
    (productId: string) =>
      state.cart.items.find((i) => i.productId === productId)?.quantity ?? 0,
    [state.cart.items]
  );

  const addToCart = useCallback(
    (productId: string, qty = 1, storeId?: string) => {
      if (qty <= 0) return;
      setState((prev) => {
        const targetStoreId = storeId || prev.cart.selectedStoreId;
        const spItem = prev.storeProducts.find(
          (sp) =>
            sp.storeId === targetStoreId &&
            sp.productId === productId &&
            sp.isAvailable &&
            !sp.isArchived
        );
        const invItem = prev.storeInventory.find(
          (inv) => inv.storeId === targetStoreId && inv.productId === productId
        );

        // Allow adding across stores in general discovery if another approved store stocks it
        const fallbackInv = !invItem
          ? prev.storeInventory.find(
              (inv) =>
                inv.productId === productId &&
                inv.stockQty > 0 &&
                prev.stores.some(
                  (s) => s.id === inv.storeId && s.approvalStatus === "Approved"
                )
            )
          : invItem;

        const availableStock = invItem?.stockQty ?? fallbackInv?.stockQty ?? 0;
        if (availableStock <= 0 && !spItem) return prev;
        if (invItem && (!spItem || invItem.stockQty <= 0)) return prev;

        const maxQty = Math.max(1, Math.floor(availableStock || 10));
        const existing = prev.cart.items.find((c) => c.productId === productId);
        const nextQty = Math.min(maxQty, (existing?.quantity ?? 0) + qty);
        const nextItems = existing
          ? prev.cart.items.map((c) =>
              c.productId === productId ? { ...c, quantity: nextQty } : c
            )
          : [...prev.cart.items, { productId, quantity: nextQty }];

        return {
          ...prev,
          cart: {
            ...prev.cart,
            selectedStoreId: targetStoreId,
            items: nextItems,
          },
        };
      });
    },
    []
  );

  const setCartQuantity = useCallback((productId: string, qty: number) => {
    setState((prev) => {
      if (qty <= 0) {
        return {
          ...prev,
          cart: {
            ...prev.cart,
            items: prev.cart.items.filter((c) => c.productId !== productId),
          },
        };
      }
      const invItem = prev.storeInventory.find(
        (i) =>
          i.storeId === prev.cart.selectedStoreId && i.productId === productId
      );
      const maxQty = invItem ? Math.max(1, Math.floor(invItem.stockQty)) : 20;
      const clamped = Math.min(maxQty, Math.floor(qty));
      const exists = prev.cart.items.some((c) => c.productId === productId);
      const nextItems = exists
        ? prev.cart.items.map((c) =>
            c.productId === productId ? { ...c, quantity: clamped } : c
          )
        : [...prev.cart.items, { productId, quantity: clamped }];

      return {
        ...prev,
        cart: { ...prev.cart, items: nextItems },
      };
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setState((prev) => ({
      ...prev,
      cart: {
        ...prev.cart,
        items: prev.cart.items.filter((c) => c.productId !== productId),
      },
    }));
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({
      ...prev,
      cart: { ...prev.cart, items: [], splitPlanAccepted: false },
    }));
  }, []);

  const selectCartStore = useCallback((storeId: string) => {
    setState((prev) => ({
      ...prev,
      cart: {
        ...prev.cart,
        selectedStoreId: storeId,
        splitPlanAccepted: false,
      },
    }));
  }, []);

  const setSplitPlanAccepted = useCallback((accepted: boolean) => {
    setState((prev) => ({
      ...prev,
      cart: { ...prev.cart, splitPlanAccepted: accepted },
    }));
  }, []);

  const reorderFromOrder = useCallback((orderId: string) => {
    setState((prev) => {
      const order = prev.orders.find((o) => o.id === orderId);
      if (!order) return prev;
      let nextItems = [...prev.cart.items];
      for (const item of order.items) {
        const spItem = prev.storeProducts.find(
          (sp) =>
            sp.storeId === order.storeId &&
            sp.productId === item.productId &&
            sp.isAvailable &&
            !sp.isArchived
        );
        const invItem = prev.storeInventory.find(
          (inv) =>
            inv.storeId === order.storeId && inv.productId === item.productId
        );
        if (!spItem || !invItem || invItem.stockQty <= 0) continue;
        const maxQty = Math.max(1, Math.floor(invItem.stockQty));
        const existing = nextItems.find((c) => c.productId === item.productId);
        if (existing) {
          nextItems = nextItems.map((c) =>
            c.productId === item.productId
              ? { ...c, quantity: Math.min(maxQty, c.quantity + item.quantity) }
              : c
          );
        } else {
          nextItems.push({
            productId: item.productId,
            quantity: Math.min(maxQty, item.quantity),
          });
        }
      }
      return {
        ...prev,
        cart: {
          ...prev.cart,
          selectedStoreId: order.storeId,
          splitPlanAccepted: false,
          items: nextItems,
        },
      };
    });
  }, []);

  // --- Order Placement (Single Store or Confirmed Split Basket) ---

  const placeOrder = useCallback(
    (input: {
      customerName: string;
      customerPhone: string;
      fulfillmentType: FulfillmentType;
      deliveryAddressLabel?: string;
      pickupSlot: PickupSlot;
      paymentMethod: PaymentMethod;
    }): StoreOrder[] => {
      if (cartTotals.detailedItems.length === 0) return [];

      const nowTime = new Date().toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      });

      const createdOrders: StoreOrder[] = [];
      let orderCounter = state.lastOrderNumber;

      if (state.cart.splitPlanAccepted && splitBasketSuggestion) {
        const splitGroupId = `SPLIT-${Date.now().toString().slice(-4)}`;
        for (const alloc of splitBasketSuggestion.allocations) {
          orderCounter += 1;
          const orderId = `AB-${orderCounter}`;
          const orderItems: OrderItem[] = alloc.items.map((entry) => ({
            productId: entry.product.id,
            name: entry.product.name,
            packSize: entry.product.packSize,
            quantity: entry.quantity,
            unitPrice: entry.unitPrice,
            mrp:
              entry.product.mrp && entry.product.mrp > entry.unitPrice
                ? entry.product.mrp
                : entry.unitPrice,
          }));
          const subtotalMrp = orderItems.reduce(
            (s, i) => s + i.mrp * i.quantity,
            0
          );
          const totalItemsCost = orderItems.reduce(
            (s, i) => s + i.unitPrice * i.quantity,
            0
          );
          createdOrders.push({
            id: orderId,
            storeId: alloc.store.id,
            storeName: alloc.store.name,
            customerId: activeCustomer.id,
            customerName: input.customerName.trim(),
            customerPhone: input.customerPhone.trim(),
            fulfillmentType: "pickup",
            pickupSlot: input.pickupSlot,
            paymentMethod: input.paymentMethod,
            paymentLabel:
              input.paymentMethod === "upi" ? "UPI Paid" : "Cash at pickup",
            status: "new",
            createdAtLabel: `Today, ${nowTime}`,
            estimatedReadyLabel: alloc.store.defaultPrepTime,
            items: orderItems,
            subtotalMrp,
            discount: Math.max(0, subtotalMrp - totalItemsCost),
            deliveryFee: alloc.charge,
            total: totalItemsCost + alloc.charge,
            splitGroupId,
          });
        }
      } else {
        orderCounter += 1;
        const orderId = `AB-${orderCounter}`;
        const comparison = basketComparisons.find(
          (c) => c.store.id === selectedStore.id
        );
        const deliveryFee =
          input.fulfillmentType === "delivery"
            ? (comparison?.deliveryFee ?? selectedStore.deliveryCharge)
            : 0;

        const orderItems: OrderItem[] = cartTotals.detailedItems.map((entry) => ({
          productId: entry.product.id,
          name: entry.product.name,
          packSize: entry.product.packSize,
          quantity: entry.quantity,
          unitPrice: entry.product.price,
          mrp:
            entry.product.mrp && entry.product.mrp > entry.product.price
              ? entry.product.mrp
              : entry.product.price,
        }));

        createdOrders.push({
          id: orderId,
          storeId: selectedStore.id,
          storeName: selectedStore.name,
          customerId: activeCustomer.id,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim(),
          fulfillmentType: input.fulfillmentType,
          deliveryAddressLabel: input.deliveryAddressLabel,
          pickupSlot: input.pickupSlot,
          paymentMethod: input.paymentMethod,
          paymentLabel:
            input.paymentMethod === "upi"
              ? "UPI Paid"
              : input.fulfillmentType === "delivery"
                ? "Cash on delivery"
                : "Cash at pickup",
          status: "new",
          createdAtLabel: `Today, ${nowTime}`,
          estimatedReadyLabel:
            input.fulfillmentType === "delivery"
              ? selectedStore.estimatedDeliveryLabel || "30–40 mins"
              : input.pickupSlot === "In 20 mins"
                ? selectedStore.defaultPrepTime
                : input.pickupSlot,
          items: orderItems,
          subtotalMrp: cartTotals.subtotalMrp,
          discount: cartTotals.discount,
          deliveryFee,
          total: cartTotals.total + deliveryFee,
        });
      }

      setState((prev) => {
        let nextInventory = [...prev.storeInventory];
        const newMovements: StockMovement[] = [];

        for (const ord of createdOrders) {
          for (const oi of ord.items) {
            nextInventory = nextInventory.map((inv) => {
              if (inv.storeId === ord.storeId && inv.productId === oi.productId) {
                return {
                  ...inv,
                  stockQty: Math.max(
                    0,
                    Number((inv.stockQty - oi.quantity).toFixed(2))
                  ),
                  lastUpdatedAt: `Today, ${nowTime}`,
                };
              }
              return inv;
            });
            const prod = prev.products.find((p) => p.id === oi.productId);
            newMovements.push({
              id: `mov-ord-${ord.id}-${oi.productId}`,
              storeId: ord.storeId,
              productId: oi.productId,
              productName: oi.name,
              type: "order",
              quantityDelta: -oi.quantity,
              unitLabel: prod?.unit ?? "unit",
              note: `Reserved for order #${ord.id}`,
              timestampLabel: `Today, ${nowTime}`,
            });
          }
        }

        return {
          ...prev,
          storeInventory: nextInventory,
          orders: [...createdOrders, ...prev.orders],
          stockMovements: [...newMovements, ...prev.stockMovements],
          cart: { ...prev.cart, items: [], splitPlanAccepted: false },
          lastOrderNumber: orderCounter,
        };
      });

      return createdOrders;
    },
    [
      activeCustomer.id,
      basketComparisons,
      cartTotals.detailedItems,
      cartTotals.discount,
      cartTotals.subtotalMrp,
      cartTotals.total,
      selectedStore.defaultPrepTime,
      selectedStore.deliveryCharge,
      selectedStore.estimatedDeliveryLabel,
      selectedStore.id,
      selectedStore.name,
      splitBasketSuggestion,
      state.cart.splitPlanAccepted,
      state.lastOrderNumber,
    ]
  );

  // --- Owner / Retailer Actions (strictly scoped to activeRetailerStore) ---

  const loginOwner = useCallback(
    (identifier: string) => {
      const matched = loginRetailer(identifier, true);
      if (!matched) {
        // Fallback for dev convenience on legacy login if seeded Sharma Kirana matches
        const defaultRet = state.retailers[0];
        setState((prev) => ({
          ...prev,
          session: {
            role: "retailer",
            customerId: null,
            retailerId: defaultRet.id,
            shopId: defaultRet.shopId,
            rememberMe: true,
          },
        }));
        setPendingSplash({ role: "retailer" });
      }
    },
    [loginRetailer, state.retailers]
  );

  const logoutOwner = useCallback(() => {
    logout();
  }, [logout]);

  const updateOrderStatus = useCallback(
    (orderId: string, nextStatus: OrderStatus) => {
      setState((prev) => {
        const targetOrder = prev.orders.find((o) => o.id === orderId);
        if (!targetOrder) return prev;

        // Enforce retailer isolation when signed in as retailer
        if (
          prev.session.role === "retailer" &&
          prev.session.shopId &&
          targetOrder.storeId !== prev.session.shopId
        ) {
          return prev;
        }

        let nextInventory = prev.storeInventory;
        let nextMovements = prev.stockMovements;
        let stockRestored = targetOrder.stockRestored ?? false;

        if (
          nextStatus === "cancelled" &&
          targetOrder.status !== "cancelled" &&
          !stockRestored
        ) {
          stockRestored = true;
          const nowTime = new Date().toLocaleTimeString("en-IN", {
            hour: "numeric",
            minute: "2-digit",
          });

          nextInventory = prev.storeInventory.map((inv) => {
            if (inv.storeId !== targetOrder.storeId) return inv;
            const ordered = targetOrder.items.find(
              (oi) => oi.productId === inv.productId
            );
            if (!ordered) return inv;
            return {
              ...inv,
              stockQty: Number((inv.stockQty + ordered.quantity).toFixed(2)),
              lastUpdatedAt: `Today, ${nowTime}`,
            };
          });

          const restoreLogs: StockMovement[] = targetOrder.items.map(
            (oi, idx) => {
              const prod = prev.products.find((p) => p.id === oi.productId);
              return {
                id: `mov-restore-${orderId}-${idx}-${Date.now()}`,
                storeId: targetOrder.storeId,
                productId: oi.productId,
                productName: oi.name,
                type: "stock-in",
                quantityDelta: oi.quantity,
                unitLabel: prod?.unit ?? "unit",
                note: `Stock restored from cancelled order #${orderId}`,
                timestampLabel: `Today, ${nowTime}`,
              };
            }
          );

          nextMovements = [...restoreLogs, ...prev.stockMovements];
        }

        const nextOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: nextStatus,
                stockRestored,
                estimatedReadyLabel:
                  nextStatus === "ready"
                    ? "Ready now"
                    : nextStatus === "collected"
                      ? "Collected"
                      : nextStatus === "cancelled"
                        ? "Cancelled"
                        : o.estimatedReadyLabel,
                counterShelf:
                  nextStatus === "ready"
                    ? o.counterShelf ?? "Counter shelf A"
                    : o.counterShelf,
              }
            : o
        );

        return {
          ...prev,
          storeInventory: nextInventory,
          orders: nextOrders,
          stockMovements: nextMovements,
        };
      });
    },
    []
  );

  const addProduct = useCallback(
    (input: {
      name: string;
      brand: string;
      category: Product["category"];
      categoryLabel: string;
      description: string;
      price: number;
      purchaseCost: number;
      stockQty: number;
      minStockThreshold: number;
      unit: UnitType;
      packSize: string;
      image?: string;
      isAvailable: boolean;
    }): ResolvedStoreProduct | null => {
      if (!activeRetailerStore) return null;
      const shopId = activeRetailerStore.id;
      const id = `prod-${Date.now()}`;
      const slug = `${slugify(input.name)}-${String(Date.now()).slice(-4)}`;

      const canonical: Product = {
        id,
        slug,
        name: input.name.trim(),
        brand: input.brand.trim() || activeRetailerStore.name,
        grade: "Standard",
        category: input.category,
        categoryLabel: input.categoryLabel,
        packSize: input.packSize.trim() || `1 ${input.unit}`,
        unit: input.unit,
        image: input.image,
        description: input.description.trim(),
        searchKeywords: [
          input.name.trim().toLowerCase(),
          input.categoryLabel.toLowerCase(),
        ],
        popularityScore: 75,
      };

      const spEntry: StoreProduct = {
        id: `sp-${shopId}-${id}`,
        storeId: shopId,
        productId: id,
        sellingPrice: input.price,
        purchaseCost: input.purchaseCost,
        isAvailable: input.isAvailable,
      };

      const invEntry: StoreInventory = {
        storeId: shopId,
        productId: id,
        stockQty: input.stockQty,
        minStockThreshold: input.minStockThreshold,
        lastUpdatedAt: "Just now",
      };

      setState((prev) => ({
        ...prev,
        products: [canonical, ...prev.products],
        storeProducts: [spEntry, ...prev.storeProducts],
        storeInventory: [invEntry, ...prev.storeInventory],
      }));

      return {
        ...canonical,
        storeId: shopId,
        storeName: activeRetailerStore.name,
        price: input.price,
        purchaseCost: input.purchaseCost,
        stockQty: input.stockQty,
        minStockThreshold: input.minStockThreshold,
        isAvailable: input.isAvailable,
      };
    },
    [activeRetailerStore]
  );

  const updateProduct = useCallback(
    (id: string, patch: Partial<ResolvedStoreProduct>) => {
      if (!activeRetailerStore) return;
      const shopId = activeRetailerStore.id;

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === id
            ? {
                ...p,
                name: patch.name ?? p.name,
                brand: patch.brand ?? p.brand,
                category: patch.category ?? p.category,
                categoryLabel: patch.categoryLabel ?? p.categoryLabel,
                description: patch.description ?? p.description,
                unit: patch.unit ?? p.unit,
                packSize: patch.packSize ?? p.packSize,
                image: patch.image ?? p.image,
              }
            : p
        ),
        storeProducts: prev.storeProducts.map((sp) =>
          sp.storeId === shopId && sp.productId === id
            ? {
                ...sp,
                sellingPrice: patch.price ?? sp.sellingPrice,
                purchaseCost: patch.purchaseCost ?? sp.purchaseCost,
                isAvailable: patch.isAvailable ?? sp.isAvailable,
                isArchived: patch.isArchived ?? sp.isArchived,
                isFreshArrival: patch.isFreshArrival ?? sp.isFreshArrival,
              }
            : sp
        ),
        storeInventory: prev.storeInventory.map((inv) =>
          inv.storeId === shopId && inv.productId === id
            ? {
                ...inv,
                stockQty: patch.stockQty ?? inv.stockQty,
                minStockThreshold:
                  patch.minStockThreshold ?? inv.minStockThreshold,
              }
            : inv
        ),
      }));
    },
    [activeRetailerStore]
  );

  const toggleProductAvailability = useCallback(
    (id: string) => {
      if (!activeRetailerStore) return;
      const shopId = activeRetailerStore.id;
      setState((prev) => ({
        ...prev,
        storeProducts: prev.storeProducts.map((sp) =>
          sp.storeId === shopId && sp.productId === id
            ? { ...sp, isAvailable: !sp.isAvailable }
            : sp
        ),
      }));
    },
    [activeRetailerStore]
  );

  const archiveProduct = useCallback(
    (id: string) => {
      if (!activeRetailerStore) return;
      const shopId = activeRetailerStore.id;
      setState((prev) => ({
        ...prev,
        storeProducts: prev.storeProducts.map((sp) =>
          sp.storeId === shopId && sp.productId === id
            ? { ...sp, isArchived: !sp.isArchived }
            : sp
        ),
      }));
    },
    [activeRetailerStore]
  );

  const publishFreshArrival = useCallback(
    (input: {
      name: string;
      price: number;
      stockQty: number;
      image?: string;
    }): ResolvedStoreProduct | null => {
      if (!activeRetailerStore) return null;
      const shopId = activeRetailerStore.id;
      const nowTime = new Date().toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      });
      const id = `prod-fresh-${Date.now()}`;
      const canonical: Product = {
        id,
        slug: slugify(input.name),
        name: input.name.trim(),
        brand: "Local Mandi",
        grade: "Morning Lot",
        category: "fresh-sabzi",
        categoryLabel: "Fresh Sabzi",
        packSize: "1 kg",
        unit: "kg",
        image: input.image || "/images/hero-fresh-vegetables.png",
        description: `Morning mandi fresh lot picked and graded at ${activeRetailerStore.name}.`,
        searchKeywords: [input.name.toLowerCase(), "fresh", "sabzi"],
        popularityScore: 92,
      };
      const spEntry: StoreProduct = {
        id: `sp-${shopId}-${id}`,
        storeId: shopId,
        productId: id,
        sellingPrice: input.price,
        purchaseCost: Math.max(1, Math.round(input.price * 0.76)),
        isAvailable: true,
        isFreshArrival: true,
        freshArrivalPublishedAt: `Today, ${nowTime}`,
      };
      const invEntry: StoreInventory = {
        storeId: shopId,
        productId: id,
        stockQty: input.stockQty,
        minStockThreshold: 5,
        lastUpdatedAt: `Today, ${nowTime}`,
      };

      setState((prev) => ({
        ...prev,
        products: [canonical, ...prev.products],
        storeProducts: [spEntry, ...prev.storeProducts],
        storeInventory: [invEntry, ...prev.storeInventory],
        stockMovements: [
          {
            id: `mov-fresh-${Date.now()}`,
            storeId: shopId,
            productId: id,
            productName: canonical.name,
            type: "stock-in",
            quantityDelta: input.stockQty,
            unitLabel: "kg",
            note: "Morning fresh arrival published",
            timestampLabel: `Today, ${nowTime}`,
          },
          ...prev.stockMovements,
        ],
      }));

      return {
        ...canonical,
        storeId: shopId,
        storeName: activeRetailerStore.name,
        price: input.price,
        purchaseCost: spEntry.purchaseCost,
        stockQty: input.stockQty,
        minStockThreshold: 5,
        isAvailable: true,
        isFreshArrival: true,
        freshArrivalPublishedAt: spEntry.freshArrivalPublishedAt,
        badgeText: "Fresh today",
        badgeVariant: "fresh",
      };
    },
    [activeRetailerStore]
  );

  const adjustStock = useCallback(
    (input: {
      productId: string;
      type: Exclude<StockMovementType, "order">;
      quantity: number;
      note?: string;
    }) => {
      if (!activeRetailerStore || input.quantity <= 0) return;
      const shopId = activeRetailerStore.id;
      const delta = input.type === "stock-in" ? input.quantity : -input.quantity;
      const nowTime = new Date().toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      });

      setState((prev) => {
        const target = prev.products.find((p) => p.id === input.productId);
        if (!target) return prev;
        const nextInventory = prev.storeInventory.map((inv) => {
          if (inv.storeId !== shopId || inv.productId !== target.id) return inv;
          return {
            ...inv,
            stockQty: Math.max(0, Number((inv.stockQty + delta).toFixed(2))),
            lastUpdatedAt: `Today, ${nowTime}`,
          };
        });

        const movement: StockMovement = {
          id: `mov-${Date.now()}`,
          storeId: shopId,
          productId: target.id,
          productName: target.name,
          type: input.type,
          quantityDelta: delta,
          unitLabel: target.unit,
          note:
            input.note?.trim() ||
            (input.type === "stock-in"
              ? "New supplier delivery"
              : input.type === "wastage"
                ? "Damaged / bruised"
                : "Manual stock correction"),
          timestampLabel: `Today, ${nowTime}`,
        };

        return {
          ...prev,
          storeInventory: nextInventory,
          stockMovements: [movement, ...prev.stockMovements],
        };
      });
    },
    [activeRetailerStore]
  );

  const updateStoreSettings = useCallback(
    (patch: Partial<Store>) => {
      if (!activeRetailerStore) return;
      const shopId = activeRetailerStore.id;
      setState((prev) => ({
        ...prev,
        stores: prev.stores.map((s) =>
          s.id === shopId ? { ...s, ...patch } : s
        ),
      }));
    },
    [activeRetailerStore]
  );

  const toggleStoreOpen = useCallback(() => {
    if (!activeRetailerStore) return;
    const shopId = activeRetailerStore.id;
    setState((prev) => ({
      ...prev,
      stores: prev.stores.map((s) =>
        s.id === shopId ? { ...s, isOpen: !s.isOpen } : s
      ),
    }));
  }, [activeRetailerStore]);

  // --- Prototype Admin / Approval Simulator ---

  const updateRetailerApprovalStatus = useCallback(
    (shopId: string, status: ApplicationStatus, note?: string) => {
      setState((prev) => {
        const nextStores = prev.stores.map((s) =>
          s.id === shopId
            ? {
                ...s,
                approvalStatus: status,
                rejectionReason:
                  status === "Rejected"
                    ? note?.trim() ||
                      "Shop exterior photo was unclear or address pin needed confirmation."
                    : undefined,
                additionalInfoNote:
                  status === "Additional Information Required"
                    ? note?.trim() ||
                      "Please confirm operating hours and store contact number."
                    : undefined,
              }
            : s
        );

        const nextRetailers = prev.retailers.map((r) =>
          r.shopId === shopId
            ? {
                ...r,
                applicationStatus: status,
                rejectionReason:
                  status === "Rejected"
                    ? note?.trim() ||
                      "Shop exterior photo was unclear or address pin needed confirmation."
                    : undefined,
                additionalInfoNote:
                  status === "Additional Information Required"
                    ? note?.trim() ||
                      "Please confirm operating hours and store contact number."
                    : undefined,
              }
            : r
        );

        // If newly approved shop has zero products yet, seed basic items from its offered categories so it participates cleanly in marketplace discovery
        let nextSp = prev.storeProducts;
        let nextInv = prev.storeInventory;
        const hasAnyProducts = prev.storeProducts.some(
          (sp) => sp.storeId === shopId
        );
        if (status === "Approved" && !hasAnyProducts) {
          const starter = prev.products.slice(0, 4);
          nextSp = [
            ...nextSp,
            ...starter.map((p) => ({
              id: `sp-${shopId}-${p.id}`,
              storeId: shopId,
              productId: p.id,
              sellingPrice: p.mrp ? Math.max(10, p.mrp - 15) : 100,
              purchaseCost: p.mrp ? Math.max(10, p.mrp - 30) : 85,
              isAvailable: true,
            })),
          ];
          nextInv = [
            ...nextInv,
            ...starter.map((p) => ({
              storeId: shopId,
              productId: p.id,
              stockQty: 12,
              minStockThreshold: 5,
              lastUpdatedAt: "Just now",
            })),
          ];
        }

        return {
          ...prev,
          stores: nextStores,
          retailers: nextRetailers,
          storeProducts: nextSp,
          storeInventory: nextInv,
        };
      });
    },
    []
  );

  const resubmitRetailerApplication = useCallback(
    (shopId: string, correctionNote: string) => {
      setState((prev) => ({
        ...prev,
        stores: prev.stores.map((s) =>
          s.id === shopId
            ? {
                ...s,
                approvalStatus: "Under Review",
                description: correctionNote.trim()
                  ? `${s.description} (Update: ${correctionNote.trim()})`
                  : s.description,
                rejectionReason: undefined,
                additionalInfoNote: undefined,
              }
            : s
        ),
        retailers: prev.retailers.map((r) =>
          r.shopId === shopId
            ? {
                ...r,
                applicationStatus: "Under Review",
                rejectionReason: undefined,
                additionalInfoNote: undefined,
              }
            : r
        ),
      }));
    },
    []
  );

  const trackRecentlyViewed = useCallback((productId: string) => {
    setState((prev) => {
      const filtered = prev.recentlyViewedIds.filter((id) => id !== productId);
      return {
        ...prev,
        recentlyViewedIds: [productId, ...filtered].slice(0, 8),
      };
    });
  }, []);

  const createShoppingList = useCallback(
    (
      name: string,
      items: { productId: string; quantity: number }[] = []
    ): ShoppingList => {
      const list: ShoppingList = {
        id: `list-${Date.now()}`,
        name: name.trim() || "Untitled Grocery List",
        items,
        updatedAtLabel: "Just now",
      };
      setState((prev) => ({
        ...prev,
        shoppingLists: [list, ...prev.shoppingLists],
      }));
      return list;
    },
    []
  );

  const renameShoppingList = useCallback((listId: string, name: string) => {
    if (!name.trim()) return;
    setState((prev) => ({
      ...prev,
      shoppingLists: prev.shoppingLists.map((l) =>
        l.id === listId
          ? { ...l, name: name.trim(), updatedAtLabel: "Updated just now" }
          : l
      ),
    }));
  }, []);

  const addProductToList = useCallback(
    (listId: string, productId: string, quantity = 1) => {
      setState((prev) => ({
        ...prev,
        shoppingLists: prev.shoppingLists.map((l) => {
          if (l.id !== listId) return l;
          const exists = l.items.find((i) => i.productId === productId);
          return {
            ...l,
            items: exists
              ? l.items.map((i) =>
                  i.productId === productId
                    ? { ...i, quantity: i.quantity + quantity }
                    : i
                )
              : [...l.items, { productId, quantity }],
            updatedAtLabel: "Updated just now",
          };
        }),
      }));
    },
    []
  );

  const removeProductFromList = useCallback(
    (listId: string, productId: string) => {
      setState((prev) => ({
        ...prev,
        shoppingLists: prev.shoppingLists.map((l) =>
          l.id === listId
            ? {
                ...l,
                items: l.items.filter((i) => i.productId !== productId),
                updatedAtLabel: "Updated just now",
              }
            : l
        ),
      }));
    },
    []
  );

  const deleteShoppingList = useCallback((listId: string) => {
    setState((prev) => ({
      ...prev,
      shoppingLists: prev.shoppingLists.filter((l) => l.id !== listId),
    }));
  }, []);

  const applyShoppingListToCart = useCallback(
    (listId: string) => {
      const target = state.shoppingLists.find((l) => l.id === listId);
      if (!target || target.items.length === 0) return;
      setState((prev) => {
        const merged = [...prev.cart.items];
        for (const li of target.items) {
          const existing = merged.find((x) => x.productId === li.productId);
          if (existing) {
            existing.quantity += li.quantity;
          } else {
            merged.push({ productId: li.productId, quantity: li.quantity });
          }
        }
        return {
          ...prev,
          cart: {
            ...prev.cart,
            items: merged,
            splitPlanAccepted: false,
          },
        };
      });
    },
    [state.shoppingLists]
  );

  const togglePriceAlert = useCallback((productId: string) => {
    setState((prev) => {
      const active = prev.priceAlertProductIds.includes(productId);
      const nextIds = active
        ? prev.priceAlertProductIds.filter((id) => id !== productId)
        : [productId, ...prev.priceAlertProductIds];
      return {
        ...prev,
        priceAlertProductIds: nextIds,
      };
    });
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback((role: UserRole) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.role === role ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const getStoreReviews = useCallback(
    (storeId: string) =>
      state.storeReviews.filter((r) => r.storeId === storeId),
    [state.storeReviews]
  );

  const addStoreReview = useCallback(
    (storeId: string, rating: number, comment: string) => {
      if (!comment.trim()) return;
      const hasCompletedOrderAtStore = state.orders.some(
        (o) =>
          o.storeId === storeId &&
          o.customerId === activeCustomer.id &&
          o.status === "collected"
      );
      const newReview: StoreReview = {
        id: `rev-${Date.now()}`,
        storeId,
        customerName: activeCustomer.fullName,
        rating: Math.min(5, Math.max(1, rating)),
        comment: comment.trim(),
        dateLabel: "Just now",
        verifiedPurchase: hasCompletedOrderAtStore,
      };
      setState((prev) => ({
        ...prev,
        storeReviews: [newReview, ...prev.storeReviews],
      }));
    },
    [activeCustomer.fullName, activeCustomer.id, state.orders]
  );

  const resetDemoData = useCallback(() => {
    setState(DEFAULT_PERSISTED);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const value: StoreContextValue = {
    isHydrated,
    session: state.session,
    activeCustomer,
    activeRetailer,
    activeRetailerStore,
    customers: state.customers,
    retailers: state.retailers,
    stores: state.stores,
    approvedStores,
    categories: INITIAL_CATEGORIES,
    canonicalProducts: state.products,
    storeProducts: state.storeProducts,
    storeInventory: state.storeInventory,
    products,
    ownerProducts,
    getStoreProducts,
    getProductOffersAcrossStores,
    cart: state.cart,
    selectedStore,
    cartTotals,
    basketComparisons,
    splitBasketSuggestion,
    orders: state.orders,
    customerOrders,
    ownerOrders,
    stockMovements: scopedStockMovements,
    storeSettings,
    customerProfile,
    ownerAuthenticated: state.session.role === "retailer",
    language: activeCustomer.preferredLanguage,
    voiceModalOpen,
    setVoiceModalOpen,
    setLanguage,
    toggleLanguage,
    authenticatedAccount,
    syncAuthenticatedAccount,
    loginCustomer,
    registerCustomer,
    loginRetailer,
    registerRetailer,
    logout,
    setCustomerLocation,
    addCustomerAddress,
    setDefaultAddress,
    removeCustomerAddress,
    toggleFavouriteStore,
    toggleSavedProduct,
    getCartQuantity,
    addToCart,
    setCartQuantity,
    removeFromCart,
    clearCart,
    selectCartStore,
    setSplitPlanAccepted,
    reorderFromOrder,
    placeOrder,
    loginOwner,
    logoutOwner,
    updateOrderStatus,
    addProduct,
    updateProduct,
    toggleProductAvailability,
    archiveProduct,
    publishFreshArrival,
    adjustStock,
    updateStoreSettings,
    toggleStoreOpen,
    updateRetailerApprovalStatus,
    resubmitRetailerApplication,
    pendingSplash,
    dismissSplash,
    recentlyViewedIds: state.recentlyViewedIds,
    trackRecentlyViewed,
    getSimilarAlternatives: useCallback(
      (productId: string) => {
        const target = state.products.find((p) => p.id === productId);
        if (!target) return [];
        return state.products
          .filter((p) => p.id !== productId && p.category === target.category)
          .slice(0, 3)
          .map((p) => {
            const storeOffer = state.storeProducts.find(
              (sp) =>
                sp.productId === p.id &&
                sp.storeId === selectedStore.id &&
                sp.isAvailable &&
                !sp.isArchived
            );
            const fallbackOffer = state.storeProducts.find(
              (sp) => sp.productId === p.id && sp.isAvailable && !sp.isArchived
            );
            const chosen = storeOffer ?? fallbackOffer;
            const storeObj = state.stores.find(
              (s) => s.id === (chosen?.storeId ?? selectedStore.id)
            );
            const inv = state.storeInventory.find(
              (i) =>
                i.productId === p.id &&
                i.storeId === (chosen?.storeId ?? selectedStore.id)
            );
            return {
              ...p,
              storeId: storeObj?.id ?? selectedStore.id,
              storeName: storeObj?.name ?? selectedStore.name,
              price: chosen?.sellingPrice ?? p.mrp ?? 100,
              purchaseCost: chosen?.purchaseCost ?? 80,
              stockQty: inv?.stockQty ?? 0,
              minStockThreshold: inv?.minStockThreshold ?? 5,
              isAvailable: Boolean(chosen?.isAvailable && (inv?.stockQty ?? 0) > 0),
            };
          });
      },
      [selectedStore.id, selectedStore.name, state.products, state.storeInventory, state.storeProducts, state.stores]
    ),
    shoppingLists: state.shoppingLists,
    createShoppingList,
    renameShoppingList,
    addProductToList,
    removeProductFromList,
    deleteShoppingList,
    applyShoppingListToCart,
    priceAlertProductIds: state.priceAlertProductIds,
    togglePriceAlert,
    notifications: state.notifications,
    markNotificationRead,
    markAllNotificationsRead,
    storeReviews: state.storeReviews,
    getStoreReviews,
    addStoreReview,
    resetDemoData,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used within a StoreProvider");
  }
  return ctx;
}
