import {
  ApplicationStatus,
  BusinessType,
  FulfillmentType,
  OrderStatus,
  PaymentMethod,
  PrismaClient,
  RoleType,
  StockMovementType,
  UnitType,
} from "@prisma/client";
import {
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
} from "../src/data/mockData";
import { toPaise } from "../src/lib/money";

const prisma = new PrismaClient();

function mapApprovalStatus(status: string): ApplicationStatus {
  switch (status) {
    case "Approved":
      return ApplicationStatus.APPROVED;
    case "Under Review":
      return ApplicationStatus.UNDER_REVIEW;
    case "Rejected":
      return ApplicationStatus.REJECTED;
    case "Additional Information Required":
      return ApplicationStatus.ADDITIONAL_INFO_REQUIRED;
    default:
      return ApplicationStatus.PENDING_VERIFICATION;
  }
}

function mapBusinessType(type: string): BusinessType {
  switch (type) {
    case "Partnership":
      return BusinessType.PARTNERSHIP;
    case "Private Limited":
      return BusinessType.PRIVATE_LIMITED;
    case "Other":
      return BusinessType.OTHER;
    default:
      return BusinessType.SOLE_PROPRIETORSHIP;
  }
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function main() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_PROD_SEED !== "true"
  ) {
    throw new Error(
      "Refusing to run seed script in NODE_ENV=production. Set ALLOW_PROD_SEED=true only for an intentional empty-database bootstrap."
    );
  }
  console.log("Seeding Apna Bazaar PostgreSQL database (sample/mock seed)...");

  // 1. Categories (includes dairy-bakery so every canonical SKU links cleanly)
  const categorySeed = [
    ...INITIAL_CATEGORIES.map((c, idx) => ({
      slug: c.slug,
      name: c.name,
      hindiName: c.hindiName,
      imageUrl: c.image,
      altText: c.alt,
      sortOrder: idx,
    })),
    {
      slug: "dairy-bakery",
      name: "Dairy & Bakery",
      hindiName: "डेयरी और बेकरी",
      imageUrl: null,
      altText: "Fresh milk, curd, and bakery staples",
      sortOrder: INITIAL_CATEGORIES.length,
    },
  ];

  const categoryIdBySlug = new Map<string, string>();
  for (const cat of categorySeed) {
    const row = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        hindiName: cat.hindiName,
        imageUrl: cat.imageUrl,
        altText: cat.altText,
        sortOrder: cat.sortOrder,
      },
      create: cat,
    });
    categoryIdBySlug.set(cat.slug, row.id);
  }

  // 2. Brands & Canonical Products
  const brandIdByName = new Map<string, string>();
  const productIdByLegacy = new Map<string, string>();

  for (const p of INITIAL_PRODUCTS) {
    let brandId = brandIdByName.get(p.brand);
    if (!brandId) {
      const b = await prisma.brand.upsert({
        where: { name: p.brand },
        update: {},
        create: {
          name: p.brand,
          slug: slugify(p.brand),
        },
      });
      brandId = b.id;
      brandIdByName.set(p.brand, brandId);
    }

    const categoryId = categoryIdBySlug.get(p.category);
    if (!categoryId) {
      throw new Error(`Missing category for slug: ${p.category}`);
    }

    const row = await prisma.product.upsert({
      where: { legacyCode: p.id },
      update: {
        name: p.name,
        brandId,
        brandName: p.brand,
        grade: p.grade,
        categoryId,
        packSize: p.packSize,
        unit: p.unit as UnitType,
        mrpPaise: p.mrp !== undefined ? toPaise(p.mrp) : null,
        primaryImageUrl: p.image ?? null,
        fallbackIcon: p.fallbackIcon ?? null,
        description: p.description,
        searchKeywords: p.searchKeywords,
        popularityScore: p.popularityScore,
      },
      create: {
        legacyCode: p.id,
        slug: p.slug,
        name: p.name,
        brandId,
        brandName: p.brand,
        grade: p.grade,
        categoryId,
        packSize: p.packSize,
        unit: p.unit as UnitType,
        mrpPaise: p.mrp !== undefined ? toPaise(p.mrp) : null,
        primaryImageUrl: p.image ?? null,
        fallbackIcon: p.fallbackIcon ?? null,
        description: p.description,
        searchKeywords: p.searchKeywords,
        popularityScore: p.popularityScore,
        isGlobalVerified: true,
      },
    });
    productIdByLegacy.set(p.id, row.id);
  }

  // 3. Seed Customers
  const customerIdByCode = new Map<string, string>();
  const userIdByCustomerCode = new Map<string, string>();

  for (const c of INITIAL_CUSTOMERS) {
    const user = await prisma.user.upsert({
      where: { phone: c.mobile },
      update: { email: c.email ?? null },
      create: {
        phone: c.mobile,
        email: c.email ?? null,
        isVerified: true,
      },
    });

    await prisma.userProfile.upsert({
      where: { userId: user.id },
      update: { displayName: c.fullName, initials: c.initials },
      create: {
        userId: user.id,
        displayName: c.fullName,
        initials: c.initials,
        preferredLanguage: c.preferredLanguage,
      },
    });

    await prisma.userRoleAssignment.upsert({
      where: { userId_role: { userId: user.id, role: RoleType.customer } },
      update: {},
      create: { userId: user.id, role: RoleType.customer },
    });

    const cp = await prisma.customerProfile.upsert({
      where: { customerCode: c.id },
      update: {
        fullName: c.fullName,
        locationLabel: c.location?.label ?? null,
        locationArea: c.location?.area ?? null,
        locationCity: c.location?.city ?? null,
        locationPin: c.location?.pinCode ?? null,
        locationLat: c.location?.lat ?? null,
        locationLng: c.location?.lng ?? null,
        locationSource: c.location?.source ?? null,
      },
      create: {
        userId: user.id,
        customerCode: c.id,
        fullName: c.fullName,
        locationLabel: c.location?.label ?? null,
        locationArea: c.location?.area ?? null,
        locationCity: c.location?.city ?? null,
        locationPin: c.location?.pinCode ?? null,
        locationLat: c.location?.lat ?? null,
        locationLng: c.location?.lng ?? null,
        locationSource: c.location?.source ?? null,
      },
    });

    customerIdByCode.set(c.id, cp.id);
    userIdByCustomerCode.set(c.id, user.id);

    const existingAddrCount = await prisma.customerAddress.count({
      where: { customerId: cp.id },
    });
    if (existingAddrCount === 0 && c.addresses.length > 0) {
      await prisma.customerAddress.createMany({
        data: c.addresses.map((a) => ({
          customerId: cp.id,
          houseNumber: a.houseNumber,
          street: a.street,
          area: a.area,
          landmark: a.landmark ?? null,
          city: a.city,
          state: a.state,
          pinCode: a.pinCode,
          addressType: a.addressType,
          isDefault: Boolean(a.isDefault),
        })),
      });
    }
  }

  // 4. Seed Retailers & Stores
  const retailerIdByCode = new Map<string, string>();
  const storeIdByCode = new Map<string, string>();

  for (const r of INITIAL_RETAILERS) {
    const user = await prisma.user.upsert({
      where: { email: r.email },
      update: { phone: r.mobile },
      create: {
        phone: r.mobile,
        email: r.email,
        isVerified: true,
      },
    });

    await prisma.userProfile.upsert({
      where: { userId: user.id },
      update: { displayName: r.ownerName },
      create: {
        userId: user.id,
        displayName: r.ownerName,
      },
    });

    await prisma.userRoleAssignment.upsert({
      where: { userId_role: { userId: user.id, role: RoleType.retailer } },
      update: {},
      create: { userId: user.id, role: RoleType.retailer },
    });

    await prisma.retailerProfile.upsert({
      where: { retailerCode: r.id },
      update: { ownerName: r.ownerName, alternatePhone: r.alternatePhone ?? null },
      create: {
        userId: user.id,
        retailerCode: r.id,
        ownerName: r.ownerName,
        alternatePhone: r.alternatePhone ?? null,
      },
    });

    const retailer = await prisma.retailer.upsert({
      where: { retailerCode: r.id },
      update: {
        ownerName: r.ownerName,
        mobile: r.mobile,
        email: r.email,
        applicationStatus: mapApprovalStatus(r.applicationStatus),
      },
      create: {
        userId: user.id,
        retailerCode: r.id,
        ownerName: r.ownerName,
        mobile: r.mobile,
        email: r.email,
        alternatePhone: r.alternatePhone ?? null,
        applicationStatus: mapApprovalStatus(r.applicationStatus),
      },
    });
    retailerIdByCode.set(r.id, retailer.id);
  }

  for (const s of INITIAL_STORES) {
    const retailerId = retailerIdByCode.get(s.retailerId);
    if (!retailerId) continue;

    const store = await prisma.store.upsert({
      where: { storeCode: s.id },
      update: {
        name: s.name,
        shortName: s.shortName,
        description: s.description,
        isOpen: s.isOpen,
        approvalStatus: mapApprovalStatus(s.approvalStatus),
        minOrderPaise: toPaise(s.minOrderAmount),
        deliveryChargePaise: toPaise(s.deliveryCharge),
        freeDeliveryAbovePaise:
          s.freeDeliveryAbove !== undefined ? toPaise(s.freeDeliveryAbove) : null,
      },
      create: {
        storeCode: s.id,
        retailerId,
        name: s.name,
        shortName: s.shortName,
        description: s.description,
        shopTypes: s.shopTypes,
        primaryCategory: s.offeredCategories[0] ?? null,
        establishedYear: s.establishedYear ? Number(s.establishedYear) || null : null,
        contactPhone: s.contactPhone,
        contactEmail: s.contactEmail ?? null,
        shopNumber: s.address.shopNumber,
        street: s.address.street,
        locality: s.address.locality,
        area: s.address.area,
        landmark: s.address.landmark,
        city: s.address.city,
        state: s.address.state,
        pinCode: s.address.pinCode,
        formattedAddress: s.address.formatted,
        latitude: s.coordinates.lat,
        longitude: s.coordinates.lng,
        logoUrl: s.logoUrl ?? null,
        gstin: s.legalInfo.gstin ?? null,
        businessRegNumber: s.legalInfo.businessRegNumber ?? null,
        pan: s.legalInfo.pan ?? null,
        fssaiNumber: s.legalInfo.fssaiNumber ?? null,
        businessType: mapBusinessType(s.legalInfo.businessType),
        operatingHoursLabel: s.legalInfo.operatingHours,
        inStorePickup: s.services.inStorePickup,
        homeDelivery: s.services.homeDelivery,
        sameDayDelivery: s.services.sameDayDelivery,
        scheduledDelivery: s.services.scheduledDelivery,
        minOrderPaise: toPaise(s.minOrderAmount),
        deliveryRadiusKm: s.deliveryRadiusKm,
        deliveryChargePaise: toPaise(s.deliveryCharge),
        freeDeliveryAbovePaise:
          s.freeDeliveryAbove !== undefined ? toPaise(s.freeDeliveryAbove) : null,
        defaultPrepTimeLabel: s.defaultPrepTime,
        estimatedDeliveryLabel: s.estimatedDeliveryLabel ?? null,
        offerTag: s.offerTag ?? null,
        isOpen: s.isOpen,
        approvalStatus: mapApprovalStatus(s.approvalStatus),
        ratingAvg: s.rating ?? null,
        reviewCount: s.reviewCount ?? 0,
        dashboardLanguage: s.dashboardLanguage,
        smsOrderAlert: s.smsOrderAlert,
        morningStockSummary: s.morningStockSummary,
        isMockSeed: Boolean(s.isMockSeed),
      },
    });
    storeIdByCode.set(s.id, store.id);

    // Seed default payment methods for each store
    for (const method of [PaymentMethod.upi, PaymentMethod.cash]) {
      await prisma.storePaymentMethod.upsert({
        where: { storeId_method: { storeId: store.id, method } },
        update: {},
        create: { storeId: store.id, method, isActive: true },
      });
    }
  }

  // 5. Store Products & Inventory
  const storeProductIdByKey = new Map<string, string>();
  for (const sp of INITIAL_STORE_PRODUCTS) {
    const storeId = storeIdByCode.get(sp.storeId);
    const productId = productIdByLegacy.get(sp.productId);
    if (!storeId || !productId) continue;

    const canonical = INITIAL_PRODUCTS.find((p) => p.id === sp.productId);
    const mrp = canonical?.mrp ?? sp.sellingPrice;
    const discount = Math.max(0, mrp - sp.sellingPrice);

    const row = await prisma.storeProduct.upsert({
      where: { storeId_productId: { storeId, productId } },
      update: {
        sellingPricePaise: toPaise(sp.sellingPrice),
        purchaseCostPaise: toPaise(sp.purchaseCost),
        discountPaise: toPaise(discount),
        isAvailable: sp.isAvailable,
        isArchived: Boolean(sp.isArchived),
        isFreshArrival: Boolean(sp.isFreshArrival),
      },
      create: {
        storeId,
        productId,
        sellingPricePaise: toPaise(sp.sellingPrice),
        mrpPaise: toPaise(mrp),
        discountPaise: toPaise(discount),
        purchaseCostPaise: toPaise(sp.purchaseCost),
        isAvailable: sp.isAvailable,
        isArchived: Boolean(sp.isArchived),
        isFreshArrival: Boolean(sp.isFreshArrival),
      },
    });
    storeProductIdByKey.set(`${sp.storeId}:${sp.productId}`, row.id);
  }

  for (const inv of INITIAL_STORE_INVENTORY) {
    const storeId = storeIdByCode.get(inv.storeId);
    const productId = productIdByLegacy.get(inv.productId);
    const storeProductId = storeProductIdByKey.get(`${inv.storeId}:${inv.productId}`);
    if (!storeId || !productId || !storeProductId) continue;

    await prisma.storeInventory.upsert({
      where: { storeId_productId: { storeId, productId } },
      update: {
        stockQty: inv.stockQty,
        minStockThreshold: inv.minStockThreshold,
      },
      create: {
        storeId,
        productId,
        storeProductId,
        stockQty: inv.stockQty,
        minStockThreshold: inv.minStockThreshold,
      },
    });
  }

  // 6. Seed Orders & Order Items (skipping orphan customer IDs cleanly by falling back to primary customer)
  const fallbackCustomerId = customerIdByCode.get("AB-CUS-100001")!;
  for (const ord of INITIAL_ORDERS) {
    const storeId = storeIdByCode.get(ord.storeId);
    const customerId = customerIdByCode.get(ord.customerId) ?? fallbackCustomerId;
    if (!storeId) continue;

    const existing = await prisma.order.findUnique({
      where: { orderNumber: ord.id },
    });
    if (existing) continue;

    await prisma.order.create({
      data: {
        orderNumber: ord.id,
        storeId,
        customerId,
        customerName: ord.customerName,
        customerPhone: ord.customerPhone,
        fulfillmentType: ord.fulfillmentType as FulfillmentType,
        deliveryAddressLabel: ord.deliveryAddressLabel ?? null,
        pickupSlot: ord.pickupSlot,
        counterShelf: ord.counterShelf ?? null,
        estimatedReadyLabel: ord.estimatedReadyLabel,
        paymentMethod: ord.paymentMethod as PaymentMethod,
        paymentLabel: ord.paymentLabel,
        status: ord.status as OrderStatus,
        subtotalMrpPaise: toPaise(ord.subtotalMrp),
        discountPaise: toPaise(ord.discount),
        deliveryFeePaise: toPaise(ord.deliveryFee),
        totalPaise: toPaise(ord.total),
        stockRestored: Boolean(ord.stockRestored),
        items: {
          create: ord.items.map((item) => ({
            storeProductId: storeProductIdByKey.get(`${ord.storeId}:${item.productId}`) ?? null,
            productLegacyId: item.productId,
            nameSnapshot: item.name,
            packSizeSnapshot: item.packSize,
            quantity: item.quantity,
            unitPricePaise: toPaise(item.unitPrice),
            mrpPaise: toPaise(item.mrp),
            lineTotalPaise: toPaise(item.unitPrice * item.quantity),
          })),
        },
      },
    });
  }

  // 7. Seed Shopping Lists for primary customer
  for (const list of INITIAL_SHOPPING_LISTS) {
    const existing = await prisma.shoppingList.findFirst({
      where: { customerId: fallbackCustomerId, name: list.name },
    });
    if (existing) continue;

    await prisma.shoppingList.create({
      data: {
        customerId: fallbackCustomerId,
        name: list.name,
        items: {
          create: list.items
            .map((li) => {
              const productId = productIdByLegacy.get(li.productId);
              if (!productId) return null;
              return { productId, quantity: li.quantity };
            })
            .filter((x): x is { productId: string; quantity: number } => Boolean(x)),
        },
      },
    });
  }

  // 8. Seed Store Reviews
  const existingReviews = await prisma.storeReview.count();
  if (existingReviews === 0) {
    for (const rev of INITIAL_STORE_REVIEWS) {
      const storeId = storeIdByCode.get(rev.storeId);
      if (!storeId) continue;
      await prisma.storeReview.create({
        data: {
          storeId,
          customerId: fallbackCustomerId,
          rating: rev.rating,
          comment: rev.comment,
          verifiedPurchase: rev.verifiedPurchase,
        },
      });
    }
  }

  // 9. Seed Initial Stock Movements
  const existingMovs = await prisma.stockMovement.count();
  if (existingMovs === 0) {
    for (const m of INITIAL_STOCK_MOVEMENTS) {
      const storeId = storeIdByCode.get(m.storeId);
      const storeProductId = storeProductIdByKey.get(`${m.storeId}:${m.productId}`);
      if (!storeId || !storeProductId) continue;
      await prisma.stockMovement.create({
        data: {
          storeId,
          storeProductId,
          type:
            m.type === "stock-in"
              ? StockMovementType.stock_in
              : m.type === "wastage"
                ? StockMovementType.wastage
                : StockMovementType.manual_adjustment,
          previousQty: 0,
          quantityDelta: m.quantityDelta,
          newQty: Math.max(0, m.quantityDelta),
          unitLabel: m.unitLabel,
          reason: m.note,
        },
      });
    }
  }

  // 10. Seed Notifications
  const primaryCustomerUserId = userIdByCustomerCode.get("AB-CUS-100001");
  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0 && primaryCustomerUserId) {
    for (const n of INITIAL_NOTIFICATIONS) {
      if (n.role === "customer") {
        await prisma.notification.create({
          data: {
            userId: primaryCustomerUserId,
            role: RoleType.customer,
            type: n.type === "price-drop" ? "price_drop" : n.type,
            title: n.title,
            message: n.message,
            href: n.href ?? null,
          },
        });
      }
    }
  }

  console.log("Apna Bazaar seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
