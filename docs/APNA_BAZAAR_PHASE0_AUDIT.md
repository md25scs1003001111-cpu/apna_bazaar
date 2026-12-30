# Apna Bazaar — Phase 0: Pre-Backend Architecture, Logic & Security Audit

> **Project Root:** `/Users/zeeshan/shop`  
> **Git Baseline Commit:** `3881718` (`chore: checkpoint signed-off Apna Bazaar frontend before backend integration`, pushed to `origin/main`)  
> **Audit Date:** 2026-12-30  
> **Phase Scope:** Git baseline, full project & logic audit, backend-compatibility mapping, and quality checks. **Zero database or API changes made.**

---

## 1. Current Project Architecture & Technology Stack

| Layer | Version / Details |
|---|---|
| Framework | Next.js `16.5.3` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`) |
| UI Runtime | React `19.3.1`, React DOM `19.3.1` |
| Language | TypeScript `^5` (`strict: true`, path alias `@/*` → `./src/*`) |
| Styling | Tailwind CSS `4.3.3` + `@tailwindcss/turbopack` + custom Botanical Glassmorphism utilities in `src/app/globals.css` |
| Icons | `lucide-react` `^1.94.0` |
| Fonts | `next/font/google`: `Inter`, `Noto Sans Devanagari`, `Fragment Mono` |
| State & Persistence | Monolithic React Context (`src/context/StoreContext.tsx`, 2,382 lines) persisted to `localStorage["apna-bazaar-marketplace-v2"]` |
| Backend / DB / API | **None.** Zero `src/app/api/` routes, zero middleware/proxy, zero ORM/DB drivers, zero `.env*` files |
| Assets | `public/images/` (21 referenced PNGs, all verified on disk, including 8 Stitch studio assets under `public/images/stitch/`) |
| Design References | Preserved under `design-reference/stitch_apna_bazaar_grocery_platform/` and `design-reference/new-stitch-apna-bazaar/` |
| Automated Tests | **None** configured in `package.json` (`dev`, `build`, `start`, `lint` only) |

### Key Configuration (`next.config.ts`)
- `allowedDevOrigins: ["10.103.75.130"]` (enables LAN mobile hydration during local dev)
- `cacheComponents: true`, `partialPrefetching: true`
- `experimental.turbopackPluginRuntimeStrategy: "forceWorkerThreads"`

---

## 2. Route Inventory (35 Application Routes — All Verified HTTP `200`)

| Group | Count | Routes |
|---|---|---|
| Entry & Admin | 2 | `/`, `/admin` *(unguarded dev simulator)* |
| Authentication | 6 | `/auth/customer`, `/auth/customer/login`, `/auth/customer/register`, `/auth/retailer`, `/auth/retailer/login` *(re-exports `/owner/login`)*, `/auth/retailer/register` |
| Customer | 15 | `/home`, `/catalogue`, `/products/[slug]`, `/stores`, `/stores/[id]`, `/cart`, `/checkout`, `/order-confirmation`, `/orders`, `/orders/[id]`, `/account`, `/lists`, `/assistant`, `/help`, `/legal` |
| Retailer / Owner | 12 | `/owner/login`, `/owner`, `/owner/orders`, `/owner/products`, `/owner/products/new`, `/owner/products/[id]/edit`, `/owner/inventory`, `/owner/fresh-arrivals`, `/owner/reports`, `/owner/copilot`, `/owner/settings`, `/owner/help` |

*For detailed per-route fields, components, and UI states, see [APNA_BAZAAR_COMPLETE_PRODUCT_AUDIT.md](../APNA_BAZAAR_COMPLETE_PRODUCT_AUDIT.md).*

---

## 3. Component & Library Inventory

- **Shared Logic (`src/lib/`):** `assistantLogic.ts` (shared customer/retailer simulated assistant parsers, live-price lookup, 6-language Web Speech `lang` codes).
- **Context & Data:** `src/context/StoreContext.tsx` (2,382 lines), `src/data/mockData.ts` (1,549 lines, including `compareBasketAcrossStores` & `computeSplitBasketSuggestion`), `src/types/index.ts` (374 lines).
- **Customer Components (`src/components/customer/`):** `CustomerShell.tsx`, `CustomerInsightsSection.tsx`, `ProductCard.tsx`, `StoreCard.tsx`, `VoiceAssistantModal.tsx`.
- **Retailer Components (`src/components/owner/`):** `OwnerShell.tsx`, `ProductForm.tsx`.
- **Analytics (`src/components/analytics/`):** `Charts.tsx` (custom SVG/HTML `LineAreaChart`, `DonutBreakdownChart`, `HorizontalBarChart`, `StackedBarChart`, `ShoppingHeatmap`).
- **UI Primitives (`src/components/ui/`):** `AccountAvatar.tsx`, `AccountMenu.tsx`, `ApnaBazaarAssistantAvatar.tsx`, `BrandLogo.tsx`, `BrandedSplashScreen.tsx`, `EmptyState.tsx`, `FloatingAssistantButton.tsx` (direct multi-turn chat + Web Speech mic), `MarketplaceFooters.tsx`, `NotificationPopover.tsx`, `QuantityStepper.tsx`, `RoleGuard.tsx`, `SkeletonLoaders.tsx`, `StatusBadge.tsx`.

---

## 4. `StoreContext` Method Inventory & Backend Classification

| Domain | Existing Methods / State | Backend Requirement | Permission / Rule | Transaction / Realtime |
|---|---|---|---|---|
| **Auth & Session** | `loginCustomer`, `registerCustomer`, `loginRetailer`, `registerRetailer`, `loginOwner`, `logout`, `logoutOwner`, `session` | Server API + HttpOnly session cookie + OTP SMS | Public → role-scoped | Atomic signup + OTP verify |
| **Customer Profile** | `activeCustomer`, `customerProfile`, `setCustomerLocation`, `addCustomerAddress`, `setDefaultAddress`, `removeCustomerAddress`, `toggleFavouriteStore`, `toggleSavedProduct` | REST/Server Actions (`customers`, `customer_addresses`) | `customer` owns row | Optimistic UI safe |
| **Catalog & Discovery** | `categories`, `products`, `approvedStores`, `getStoreProducts`, `getProductOffersAcrossStores`, `recentlyViewedIds`, `trackRecentlyViewed`, `getSimilarAlternatives` | Public cached read APIs + PostGIS/Haversine distance | Approved stores only (`approval_status = 'Approved'`) | CDN/ISR cacheable |
| **Cart & Comparison** | `cart`, `selectedStore`, `cartTotals`, `basketComparisons`, `splitBasketSuggestion`, `addToCart`, `setCartQuantity`, `removeFromCart`, `clearCart`, `selectCartStore`, `setSplitPlanAccepted`, `reorderFromOrder` | Server cart sync + **server-authoritative** pricing & comparison | `customer` (or guest cookie) | Validate live stock on read & checkout |
| **Orders** | `orders`, `customerOrders`, `ownerOrders`, `placeOrder`, `updateOrderStatus` | Server API + DB transaction | Customer creates/cancels `new`; Retailer updates own `shop_id` only | **Atomic SQL transaction** (deduct/restore stock + ledger) + **Realtime push** |
| **Retailer Products** | `ownerProducts`, `addProduct`, `updateProduct`, `toggleProductAvailability`, `archiveProduct`, `publishFreshArrival` | Server API (`store_products` vs canonical `products`) | `retailer` owns `shop_id` | Fresh arrival → notify nearby users |
| **Inventory** | `stockMovements`, `adjustStock` | Server API (`store_inventory`, `stock_movements`) | `retailer` owns `shop_id` | **Atomic transaction**, non-negative CHECK constraint |
| **Settings** | `storeSettings`, `updateStoreSettings`, `toggleStoreOpen` | Server API (`stores`) | `retailer` owns `shop_id` | Realtime store open/closed state |
| **Lists & Alerts** | `shoppingLists`, list CRUD, `applyShoppingListToCart`, `priceAlertProductIds`, `togglePriceAlert` | Server API (`shopping_lists`, `price_alerts`) | `customer` owns row | Background price-drop trigger |
| **Reviews** | `storeReviews`, `getStoreReviews`, `addStoreReview` | Server API (`store_reviews`) | Verified `collected` order check | Recompute `rating` & `review_count` server-side |
| **Notifications** | `notifications`, `markNotificationRead`, `markAllNotificationsRead` | Server API + FCM / WhatsApp / SMS | Role & user scoped | **Realtime push / WebSocket** |
| **Admin Approval** | `updateRetailerApprovalStatus`, `resubmitRetailerApplication` | Protected Admin API (`/api/admin/**`) | **`admin` RBAC required** (retailer can only resubmit own shop) | Audit log table |
| **UI / Demo** | `language`, `setLanguage`, `toggleLanguage`, `voiceModalOpen`, `pendingSplash`, `resetDemoData` | Keep client-side (persist `preferredLanguage` in DB); remove `resetDemoData` in prod | Client UI | — |

---

## 5. Current Mock Systems to Replace

1. **`localStorage` Persistence (`apna-bazaar-marketplace-v2`):** Entire marketplace state stored in one JSON blob; silently swallows `QuotaExceededError` on large base64 uploads.
2. **Auth & OTP:** Any 6+ char password accepted; 6-digit OTP displayed on screen; `loginCustomer` auto-creates accounts for unknown identifiers; legacy `loginOwner` falls back to `retailers[0]`.
3. **Payments:** Radio selection (`upi` / `cash`) with no gateway order creation, webhook verification, or refunds.
4. **Media Storage:** Product/fresh-arrival images use preset `/images/*.png` paths; retailer onboarding converts up to 5×5 MB uploads into raw base64 `dataUrl` strings stored in `localStorage`.
5. **Geolocation & Maps:** Browser GPS hardcodes `Indiranagar, 560038`; retailer map pin is a CSS grid anchored to `(12.9784, 77.6408)`.
6. **AI Assistants:** `src/lib/assistantLogic.ts` uses keyword matching (no LLM); Web Speech API only captures real audio over `https://` or `localhost` (falls back gracefully on plain HTTP LAN).
7. **Notifications & Analytics:** `notifications` has 4 static entries (no dynamic emission); Reports & Customer Insights mix hardcoded seed baselines with live orders.

---

## 6. Verified Logic Issues & Quirks (Task 3 Audit)

### A. Checkout Validation (`src/app/checkout/page.tsx`)
- **Missing `minOrderAmount` enforcement:** `selectedStore.minOrderAmount` is displayed on store cards but never checked before `placeOrder()` in `/checkout` or `StoreContext.tsx`.
- **Missing delivery address validation:** If `fulfillmentType === "delivery"` and `customerProfile.addresses` is empty (`chosenAddress === undefined`), checkout still submits with `deliveryAddressLabel: undefined`.
- **Separate pickup vs delivery checks:** `pickup` requires valid name + 10-digit phone + store open + pickup slot; `delivery` additionally needs `selectedStore.services.homeDelivery`, valid address, `total >= minOrderAmount`, and radius check (post-PostGIS).
- **Cart vs Checkout delivery fee mismatch:** `StoreContext.tsx` hardcodes `cartTotals.deliveryFee = 0` (delivery fee only calculates inside `/checkout` and `placeOrder`).
- **Role guard style:** `/checkout` and `/assistant` use inline `if (session.role === "retailer")` checks instead of shared `<RoleGuard>`.

### B. Product Ownership & Multi-Store Data (`src/context/StoreContext.tsx:1687-1731`)
- **`updateProduct()` mutates shared canonical `Product` fields globally:** Editing `name`, `brand`, `category`, `categoryLabel`, `description`, `unit`, `packSize`, or `image` updates `prev.products` across **ALL stores** selling that `productId`.
- **Required backend split:**
  - **Canonical `products` (Platform/Admin-curated or shared master SKU):** `id`, `slug`, `name`, `brand`, `grade`, `category_id`, `pack_size`, `unit`, `mrp`, `image_url`, `description`, `search_keywords`.
  - **Per-store `store_products` (Retailer-owned strictly by `store_id`):** `selling_price`, `purchase_cost`, `is_available`, `is_archived`, `is_fresh_arrival`, optional `store_override_name`/`store_image_url` (for custom store items), `store_product_description`.
  - Retailers must **never** be allowed to mutate canonical master rows used by other shops.

### C. Retailer Order Information (`src/app/owner/orders/page.tsx`)
Currently displays: `#id`, status badge, `createdAtLabel`, `pickupSlot`, `counterShelf`, `customerName`, `total`, `paymentLabel`, and comma-joined item names/packSizes/quantities.
**Missing from UI (already present on `StoreOrder` type!):**
- `customerPhone` (essential for contacting customer on pickup/delivery).
- `fulfillmentType` badge (`Pickup` vs `Home Delivery`).
- `deliveryAddressLabel` (mandatory when `fulfillmentType === "delivery"`).
- Distinct `order.deliveryFee`, `order.discount`, and `order.subtotalMrp` breakdown.
- State-machine transition guard on `updateOrderStatus()` (currently allows any status → any status; missing `ready → cancelled` / no-show option).

### D. Admin Security (`src/app/admin/page.tsx`)
- **CRITICAL SECURITY GAP:** `/admin` has **NO `RoleGuard`, NO auth check, and NO server authorization**. Any unauthenticated user, customer, or retailer can visit `/admin` and approve/reject any shop.
- **Required production fix:** Move admin to dedicated `admin` role in database RBAC, enforce server-side session checks in both Next.js middleware/layout AND `/api/admin/**` route handlers, add immutable `store_approval_logs` audit trail, and support document/photo review.

### E. Other Notable Quirks Found
- `applyShoppingListToCart` (`StoreContext.tsx`) mutates `existing.quantity` directly inside a shallow-copied array and does not clamp to stock.
- `auth/retailer/register` silently drops `weeklyClosingDay` and `acceptedPayments` when calling `registerRetailer()`; `landmark` is labeled `*` but unvalidated; PAN/FSSAI/email/establishedYear lack regex validation.
- `owner/reports` `fromDate`/`toDate` inputs are unwired; seed daily trend buckets sum to `16,400+` vs `dailyRev = 11,168`; regional demand is hardcoded Indiranagar/Domlur; CSV export lacks formula-injection escaping.
- `owner/copilot/page.tsx` (standalone page) still carries the legacy `11924` seed revenue leak (unlike `src/lib/assistantLogic.ts`, which is fixed and store-scoped).
- `owner/settings` lacks post-hydration `useEffect` sync and edit fields for logo/photos/legal/delivery settings.
- `dairy-bakery` category exists on `prod-milk` but is missing from `INITIAL_CATEGORIES`.
- `products/[slug]`, `orders/[id]`, and `order-confirmation` silently fall back instead of showing 404/Not Found states.
- `language` toggle translates only 3 strings on `/home` (full i18n dictionary needed for `en`/`hi`/`hinglish`/`ur`/`bho`/`mai`).

---

## 7. Security Gaps Checklist (Must Resolve Before Launch)

1. Zero server-side authentication or session cookies.
2. Client-controlled `localStorage` state (prices, roles, totals, approval statuses can be edited in DevTools).
3. Unguarded `/admin` route.
4. No rate limiting, OTP expiry, CAPTCHA, or brute-force protection.
5. No webhook signature verification for payments.
6. No server-side file type/size/malware scanning for uploaded images.
7. CSV formula injection risk on `/owner/reports` export.
8. Placeholder legal/privacy/DPDP compliance copy in `/legal`, `/help`, `/owner/help`.

---

## 8. Phase 0 Quality Check Results

| Check | Result | Details |
|---|---|---|
| **Git Checkpoint Commit** | **Passed** | `3881718` (`60 files changed, 5154 insertions(+), 1214 deletions(-)`) |
| **Git Push (`origin/main`)** | **Passed** | Pushed `31fdf5d..3881718` (no force push, zero secrets staged) |
| **Image Reference Audit** | **Passed** | `21/21` `/images/...` references in `src/` exist on disk under `public/` |
| **TypeScript (`npx tsc --noEmit`)** | **Passed** | `0` errors |
| **ESLint (`npm run lint`)** | **Passed** | `0` errors, `0` warnings |
| **Production Build (`npm run build`)** | **Passed** | `38/38` static/partial-prerender routes generated cleanly |
| **Live Route Verification (`http://localhost:3000`)** | **Passed** | All **35/35** application routes returned HTTP `200` |
| **Automated E2E / Unit Tests** | **Not configured** | No test runner (Playwright/Vitest) installed yet |
| **Physical Mobile Handset QA** | **Not executed here** | Pending manual verification on iOS Safari & Android Chrome |
