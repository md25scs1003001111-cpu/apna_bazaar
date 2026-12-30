# Apna Bazaar — Complete Product Audit, Feature Inventory & Technical Documentation

> **Audit Type:** Read-Only Architecture, Product & Codebase Audit  
> **Project Root:** `/Users/zeeshan/shop`  
> **Audit Date:** 2026-12-30  
> **Current Git Commit:** `31fdf5d` (`main`, plus uncommitted local mobile fixes documented in Section 11)  
> **Purpose:** Complete ground-truth reference for redesigning both desktop and mobile interfaces in **Google Stitch** without losing existing functionality, routes, data structures, or business logic.

---

## 1. Executive Summary

**Apna Bazaar** is a Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 **frontend-only prototype** of a hyperlocal multi-store Indian neighbourhood grocery (*kirana*) marketplace. It contains **35 application routes**, **59 TypeScript/TSX source files (~23,207 lines)**, **20+ reusable UI components**, and a single centralized React Context (`StoreContext.tsx`, 2,382 lines) backed by browser `localStorage` (`apna-bazaar-marketplace-v2`).

### Snapshot Verdict
| Dimension | Current State |
|---|---|
| **Backend / Database / API Routes** | **None.** Zero files in `src/app/api/`, zero database drivers, zero middleware/proxy, zero external AI/payment/SMS SDKs. |
| **Authentication & OTP** | **Simulated client-side only.** Passwords and 6-digit OTPs are kept only in ephemeral React state and never verified against a server or persisted. |
| **Multi-Store Marketplace Logic** | **Genuine client-side business logic.** Canonical products map across approved stores with per-store pricing, stock, basket comparison, greedy split-basket allocation, order creation, stock deduction, and cancellation restoration. |
| **Customer & Retailer Separation** | **Enforced in frontend UI** via `RoleGuard`, `OwnerShell`, and `CustomerShell` (except `/admin`, which is intentionally unguarded as a dev simulator). |
| **AI Assistants (`Bazaar Buddy` & `Owner Copilot`)** | **100% simulated keyword matching** (no LLM, no speech-to-text API, Devanagari script not parsed). |
| **Analytics & Charts** | **Custom hand-coded SVG/HTML charts** (`Charts.tsx`) mixing live `localStorage` orders with hardcoded baseline mock datasets. |
| **Visual Design Foundation** | Clean token-based system in `globals.css` (deep forest green `#245C43`, soft sage `#6E9F63`, warm cream `#FAFAF6`, turmeric gold `#E9B85A`, Inter + Noto Sans Devanagari + Fragment Mono). |
| **Mobile Readiness** | Previously broken over LAN IP (`10.103.75.130`) due to missing `allowedDevOrigins` in `next.config.ts` (fixed locally in current working tree); several table, touch-target, modal-backdrop, and header-slot responsiveness gaps remain. **Full physical iPhone/Android QA is still unverified.** |

### Critical Honest Takeaways Before Redesigning in Google Stitch
1. **No production backend exists yet** — every "real" workflow persists only inside the user's browser `localStorage`.
2. **Real strengths worth preserving:** canonical cross-store product matching, complete-basket multi-store comparison, split-basket planner, role-isolated multi-retailer state, 8-step retailer onboarding with verification queue, stock movement ledger, and cancellation stock restoration.
3. **Key bugs/gaps to fix alongside or before the Stitch redesign:** hardcoded/inconsistent AI prices and baselines, unwired date pickers in Retailer Reports, shared canonical product edits mutating other stores, missing delivery details in Retailer Orders, silent `customerPhone`/`fulfillmentType` omission, unguarded `/admin`, and missing i18n coverage for Hindi/Hinglish.

---

## 2. Product Overview

### What Apna Bazaar Does
Apna Bazaar connects neighbourhood shoppers with local Indian *kirana* and provision stores through a unified dual-sided web application:
- **Customers** discover nearby approved grocery stores, search daily staples, compare identical *canonical* basket totals across multiple stores, optionally split orders across stores for the lowest price, place pickup or home-delivery orders, track order progress, manage saved lists/addresses/favourites, and view spending insights.
- **Retailers / Shop Owners** register their shop via an 8-step onboarding wizard, await verification approval, manage products and owner-only purchase costs/margins, adjust stock and wastage via an auditable ledger, publish morning fresh arrivals, process orders, inspect sales & demand intelligence reports, and interact with a simulated AI Copilot.

### Target Users
1. **Neighbourhood Household Shoppers (Customers):** Value local trust, pack-level price transparency, quick pickup or local delivery, Hinglish/Hindi comfort, and repeat monthly ration lists.
2. **Local Kirana & Provision Store Owners (Retailers):** Need fast order acceptance, simple stock-in/wastage logging, morning *sabzi* updates, margin visibility, and clear low-stock alerts on both mobile counters and desktop back-offices.
3. **Platform Administrators (Simulated via `/admin`):** Review and approve/reject pending retailer onboarding applications before stores appear publicly.

### Multi-Store Marketplace Model
- A **canonical `Product` catalog** (brand, grade, pack size, unit) is decoupled from store-specific pricing (`StoreProduct`) and quantities (`StoreInventory`).
- Only stores with `approvalStatus === "Approved"` are visible on the customer storefront (`approvedStores`).
- **4 seeded approved stores** (`Sharma Kirana`, `Sri Lakshmi Provision Mart`, `Annapurna Fresh & Staples`, `Kaveri Supermart Express`) and **1 seeded pending store** (`Gupta Kirana Mart`).
- Any newly registered retailer starts as `Pending Verification` and is invisible to customers until approved in `/admin`.

### Main Differentiating Features
1. **Equivalent Canonical Basket Comparison:** Matches exact SKU/pack/brand across stores and surfaces `Cheapest Basket`, `Nearest Store`, and `Best Overall Match` badges.
2. **Smart Split-Basket Planner:** Greedily allocates items across 2+ approved stores to maximize savings and creates linked orders sharing a `splitGroupId`.
3. **Strict Dual-Role Isolation:** Prevents customers from entering retailer routes and retailers from entering customer routes without signing out.
4. **Hinglish-Friendly Prototype Assistants & Fresh Sabzi Flow:** Models the Indian kirana rhythm (morning arrivals, counter pickup shelves, UPI/Cash at counter).

### Development Stage Breakdown
| Category | Included Functionality |
|---|---|
| **Implemented in Frontend Prototype (`localStorage`)** | Role selection, customer/retailer registration state creation, demo login/logout, catalog search/filter/sort, cross-store offers, cart/comparison/split orders, checkout order creation, stock deduction/restoration, shopping list CRUD, address CRUD, favourites, saved staples, store reviews, retailer product CRUD/archive, inventory ledger, fresh arrival creation, approval status workflow, CSV/TXT export, browser print. |
| **Simulated with Mock Data / Keyword Logic** | Authentication & password checks, 6-digit OTP verification, SMS/email/WhatsApp alerts, UPI/Cash payment processing, GPS reverse-geocoding & distance calculation, map pin picker, image upload progress bars, `Bazaar Buddy` & `Owner Copilot` AI/voice assistants, historical sales trends, busy-hour heatmaps, store ratings, regional demand intelligence. |
| **Planned / Not Yet Implemented** | Backend APIs, PostgreSQL/cloud database, real auth & encrypted credentials, real SMS/OTP gateway, real payment gateway (Razorpay/UPI intent), real geolocation/maps SDK (Google Maps/Mapbox), cloud image storage (S3/Cloudinary), real LLM & speech recognition (`SpeechRecognition`/Whisper), true multi-language i18n, live push/WebSocket notifications, admin RBAC, automated price-alert triggers, courier tracking. |

---

## 3. Complete Customer-Side Feature Inventory

### 3.1 Account & Authentication
| Feature | Current State | Exact Code Behavior |
|---|---|---|
| **Role Selection (`/`)** | Functional (prototype) | Presents Customer vs Retailer cards; supports `?switch=1` banner when switching active roles. |
| **Customer Auth Choice (`/auth/customer`)** | Functional | Links to Login or Register; wrapped in `RoleGuard("customer")`. |
| **Existing Customer Login (`/auth/customer/login`)** | Simulated auth | Supports **Password** (any ≥ 6 chars) or **Mock OTP** (6-digit code shown on screen with Auto-fill & 30s resend). Validates identifier format (email or ≥ 10 digits). **Important:** `loginCustomer()` auto-creates a new `AB-CUS-*` account if the identifier doesn't match a seeded customer. Remembers choice via `rememberMe` flag in `session`. |
| **Customer Registration (`/auth/customer/register`)** | Functional wizard / Simulated OTP | 5-step flow: (1) Personal info + password strength meter + confirm password, (2) Mock 6-digit OTP with Fill OTP & 30s resend timer, (3) Address form (`houseNumber`, `street`, `area`, optional `landmark`, `city`, `state`, 6-digit `pinCode`, type `Home`/`Work`/`Other`), (4) Location access (GPS via `navigator.geolocation`, 4 preset manual areas, or Skip), (5) Confirmation displaying generated `AB-CUS-*` ID. Passwords & OTPs are cleared immediately from state and never persisted. |
| **Password Recovery** | Simulated notice | "Forgot Password?" displays an info message directing users to use the OTP tab or any 6+ character password. |
| **Profile Management (`/account`)** | Functional (view + settings) | Shows name, `AB-CUS-*` ID, phone, email, neighbourhood, language dropdown (`en`/`hi`/`hinglish`), demo reset button, sign out button. No edit-name/phone/email form exists. |
| **Saved Addresses (`/account#addresses`)** | Functional | Create (with 6-digit PIN check), set default, and delete addresses. |
| **Location Permissions (`CustomerShell` modal & `/stores`)** | Simulated | Calls browser `navigator.geolocation`, **but hardcodes `Indiranagar, Bengaluru 560038`** regardless of actual coordinates. Manual picker lists 4 areas in `CustomerShell` (includes Koramangala) vs only 3 in `/stores`. Changing location does **not** recalculate store distances or filter stores. |
| **Account Settings & Logout** | Functional | `AccountMenu` dropdown provides Profile, Settings, Help, Privacy, and Sign Out with confirmation modal (resets `session` to `null` and redirects to `/`). |

### 3.2 Shopping Experience
| Feature | Current State | Exact Code Behavior |
|---|---|---|
| **Homepage (`/home`)** | Functional (prototype) | Hero banner, location/compare strip, horizontal nearby store carousel with desktop scroll arrows, top 4 stores grid, 6-category strip, recently viewed (up to 4), fresh arrivals (4), popular staples (4). |
| **Product Catalogue (`/catalogue`)** | Functional | Search (`?q=`), category pills (6 from `INITIAL_CATEGORIES` + hardcoded `Dairy & Bakery`), price bands (`All`, `< ₹100`, `₹100–₹300`, `₹300+`), `In stock only` checkbox, `Special offers` toggle, sorting (`popularity`, `price-asc`, `price-desc`, `fresh`). |
| **Product Details (`/products/[slug]`)** | Functional | Product image/fallback icon, brand, category, pack size, grade, price, MRP, savings, fulfilling store, stock badge, description, qty stepper (clamped to `stockQty`), **cross-store price comparison table** (cheapest-first), up to 3 similar category alternatives, frequently bought together list, price alert toggle, saved toggle. *(Bug: unknown slug silently falls back to first non-archived product.)* |
| **Product Images** | Static local PNGs + icon fallbacks | 14 canonical products: 11 use `/images/*.png` (10 unique files; `/images/turmeric-haldi.png` reused for Turmeric & Garam Masala), 3 use fallback icons (`prod-milk`, `prod-sugar`, `prod-brown-sugar`). |
| **Pricing, Discounts & Availability** | Functional | `sellingPrice` per store vs canonical `mrp`; badge shows `"Fresh today"` or `"Save ₹X"`; out-of-stock/hidden/archived states enforced. |
| **Quantity & Cart (`/cart`)** | Functional | Add/increment/decrement/remove/clear cart. Clamped to available inventory. Bill summary shows MRP subtotal, discount, and total. *(Quirk: `cartTotals.deliveryFee` is hardcoded to `0` and bill summary hardcodes `"Shop pickup fee: Free"`.)* |
| **Checkout (`/checkout`)** | Simulated payment / Functional order creation | Step 2 of 2: validates full name (≥ 2 chars) & phone (≥ 10 digits); toggles `In-store pickup` vs `Home delivery` (only when single store supports delivery); saved address dropdown; time slot radios (`In 20 mins`, `5:00 – 6:00 PM`, `7:00 – 8:00 PM`); demo payment method (`upi` or `cash`); blocks submission if single store is closed. *(Gaps: does not enforce `minOrderAmount` or require an address if none saved.)* |
| **Order Confirmation (`/order-confirmation`)** | Functional | Displays created single or split order ID(s), fulfillment details, ready time, itemized lines, and `.txt` receipt download. *(Bug: missing query param silently falls back to `orders[0]`.)* |
| **Order Tracking (`/orders/[id]`)** | Functional (manual retailer progression) | 5-step timeline (`Order received` → `Accepted` → `Preparing` → `Ready for pickup` → `Collected`), `tel:` shop call link, cancel order button (only when status is `new`; restores stock), `.txt` receipt download. *(Bug: hardcodes pickup copy even for delivery orders; Back button links to `/account` instead of `/orders`; unknown ID falls back to `orders[0]`.)* |
| **Order History & Reordering (`/orders`, `/account`)** | Functional | Lists customer orders with live price-delta badges (`Now ₹X cheaper` / `+₹X`). One-tap `Reorder` merges in-stock items back into cart at the original store and jumps to `/cart#compare`. |
| **Favourites & Saved Shopping Lists (`/account`, `/lists`)** | Functional | Heart toggle on products & stores. Full shopping list CRUD (create, rename, delete, add item, remove item) + `Save as list` from `/cart` + `Load into basket & compare stores`. *(Quirk: no quantity stepper inside `/lists`.)* |

### 3.3 Store Discovery & Marketplace
- **Nearby Stores (`/stores`) & Store Profiles (`/stores/[id]`):** Shows only `Approved` stores. Supports search (name, description, offered categories), neighbourhood dropdown, GPS button, quick filter pills (`All`, `Nearest`, `Highest rated`, `Lowest prices`, `Pickup available`, `Delivery available`, `Open now`, `Special offers`), favourite toggle, active basket store switching, and customer reviews (with automatic `verifiedPurchase` flag based on `collected` orders).
- **Basket Comparison (`/cart#compare`):** Compares complete vs partial baskets across approved stores strictly by canonical `productId`. Computes `itemsTotal`, `pickupTotal`, `deliveryFee`, `deliveryTotal` *(computed in `mockData.ts` but NOT displayed/toggled in `/cart`)*, `savingsVsHighest`, and badges (`Cheapest Basket`, `Nearest Store`, `Best Overall Match`).
- **Split-Basket Allocation:** Greedily allocates each SKU to the cheapest in-stock approved store when cart has ≥ 2 items spanning ≥ 2 stores; requires explicit user confirmation; hardcodes free in-store pickup (`charge: 0`).
- **Store Recommendations:** Limited to the heuristic `Best Overall Match` badge formula and `similarAlternatives` on product pages. No ML/personalization engine.
- **Note on `"Nearest"`:** Filter `"nearest"` on `/stores` sorts identically to `"all"` (static `distanceKm`). Submitting a store review does **not** recalculate `store.rating` or `store.reviewCount`.

### 3.4 Customer AI Assistant (`Bazaar Buddy` & `VoiceAssistantModal`)
- **Identity & Entry Points:** Named **Bazaar Buddy** with custom avatar (`ApnaBazaarAssistantAvatar`). Full page at `/assistant` (linked from header chip, floating bottom-right button, slide-out drawer, `/home`, `/help`, `CustomerInsightsSection`, and modal); bottom-sheet/modal `VoiceAssistantModal` triggered by search-bar mic icons on `/home` & `/catalogue` and `/home` hero `Speak list`.
- **UI & Confirmation:** Single-turn chat view (no multi-turn conversation history), suggested prompt pills, editable checklist with checkboxes, explicit `Confirm & add` action before calling `addToCart`.
- **Real vs Simulated:** **100% simulated client-side substring matching** (`.toLowerCase().includes(...)`). Zero LLM/API calls, zero `SpeechRecognition`/`MediaRecorder` voice APIs (mic button loads a hardcoded demo prompt `"5 kg atta aur 1 L sarso tel"`).
- **Language Support:** Matches English and **romanized Hinglish** keywords only (10 SKUs in `/assistant`, 8 SKUs in `VoiceAssistantModal`). **Devanagari Hindi script is NOT parsed.** The language selector on `/assistant` is purely cosmetic.
- **Critical Data Bug:** Both surfaces display **hardcoded prices/pack sizes** instead of live store data (e.g., `prod-basmati-rice`, a 5 kg ₹515–₹560 pack, displays as `1 kg · ₹110` on `/assistant` and `2 kg · ₹220` in `VoiceAssistantModal`).

### 3.5 Customer Analytics (`CustomerInsightsSection.tsx` inside `/account#insights`)
- **Charts Library:** 100% custom hand-coded SVG/HTML (`src/components/analytics/Charts.tsx`): `LineAreaChart`, `DonutBreakdownChart`, `HorizontalBarChart`, `StackedBarChart`, `ShoppingHeatmap`.
- **Implemented (Computed Live from `customerOrders`):** Recorded spend, average order value, total MRP savings, spending by category (donut), spending by store (stacked bar), top 5 most purchased staples (horizontal bar), Bazaar Buddy insight bullets, tracked price alert count, cross-store price spread on previously ordered items (`cheaperOffers`).
- **Simulated / Hardcoded:** Spend trend chart (`This Week` / `This Month` / `This Year`) mixes hardcoded sample baseline points with live orders; `ShoppingHeatmap` is **100% static** (`[[0,1,0,1,0,2,1],[1,0,1,0,1,0,1]]`).
- **Missing / Broken:** `period` selector only updates the trend chart (not KPIs or other charts); clicking a donut slice does **not** filter other charts/KPIs; no custom date range; no budget/goal tracking; no pickup-vs-delivery breakdown; no store-comparison savings total. Plain-text `.txt` export and `window.print()` work.

---

## 4. Complete Retailer-Side Feature Inventory

### 4.1 Retailer Account & 8-Step Onboarding (`/auth/retailer`, `/owner/login`, `/auth/retailer/register`)
- **Login (`/owner/login`, re-exported at `/auth/retailer/login`):** Password (any ≥ 6 chars) or dev mock OTP (6-digit code shown on screen). **Strict match** against seeded or registered retailers (`email`, last 10 digits of `mobile`, `AB-RET-*`, or `AB-SHOP-*`). Includes quick-fill demo buttons for the 5 seeded retailers.
- **8-Step Onboarding Wizard (`/auth/retailer/register`, 1,709 lines):**
  1. **Owner Info:** `ownerName`, `mobile` (10-digit Indian regex), `email` (regex), optional `alternatePhone`, `password` (≥ 8 chars), `confirmPassword`. (Passwords stay in local state only.)
  2. **Shop Info:** `shopName`, optional `establishedYear` (unvalidated), `shopDescription` (≥ 10 chars), `shopTypes` (11 multi-select pills, ≥ 1), `contactPhone`, optional `contactEmail` (unvalidated).
  3. **Address & Map:** `shopNumber`, `street`, `locality`, `area`, `landmark` *(labeled `*` but NOT validated!)*, `city`, `state`, 6-digit `pinCode`, plus simulated CSS grid map-pin selector and `navigator.geolocation`. *(Bug: clicking the grid always resets coordinates relative to Indiranagar `12.9784, 77.6408`.)*
  4. **Shop Photos & Branding:** Optional logo + 5 photo slots (`exterior *`, `interior *`, `shelves *`, `display`, `extra`) + multi-upload. Accepts JPG/PNG/WebP ≤ 5 MB, stores **raw base64 `dataUrl` in `localStorage`** with simulated 200ms progress bar. *(Bug: enforces total count `>= 3`, not the 3 specific required slots.)*
  5. **Business & Legal:** `businessType`, `operatingHours`, optional `gstin` (validated with 15-char GSTIN regex), optional `fssaiNumber`/`businessRegNumber`/`pan` *(unvalidated)*, `weeklyClosingDay`, `acceptedPayments`. *(Bug: `weeklyClosingDay` and `acceptedPayments` are silently dropped and never passed to `registerRetailer()`.)*
  6. **Catalog & Services:** `offeredCategories` (11 pills, ≥ 1), `inStorePickup`, `homeDelivery`, `sameDayDelivery`, `scheduledDelivery`, `minOrderAmount`, `deliveryRadiusKm`, `deliveryCharge`. *(Delivery inputs remain visible even if `homeDelivery` is unchecked.)*
  7. **OTP & Submit:** Dev mock 6-digit OTP + Auto-fill + 30s resend, registration summary (omits several legal/hours fields), 3 mandatory declaration/terms/privacy checkboxes.
  8. **Confirmation:** Displays generated `AB-RET-*` and `AB-SHOP-*` IDs, `Pending Verification` badge, signs retailer in, and links to `/owner`.
- **Verification Status Handling:** Unapproved stores (`Pending Verification`, `Under Review`, `Additional Information Required`, `Rejected`) see the Application Status Dashboard on `/owner` and cannot access operational sub-pages (`OwnerShell` blocks them). `Rejected` and `Additional Information Required` include a correction resubmission form that moves status to `Under Review`.
- **Store Settings (`/owner/settings`):** Edit shop name, phone, formatted address, opening/closing time, default prep time, open/closed toggle, dashboard language label, SMS/morning summary checkboxes. *(Gaps: no `useEffect` hydration sync on hard reload; cannot edit logo, photos, description, legal info, delivery radius/fee, or services.)*
- **Logout:** Via `AccountMenu` confirmation modal or sidebar/drawer Sign Out.

### 4.2 Retailer Dashboard (`/owner`)
- **Chrome (`OwnerShell.tsx`):** Persistent 256px desktop sidebar (`hidden lg:flex`), sticky header with mobile drawer hamburger, `NotificationPopover`, `AccountMenu`, and fixed 5-tab mobile bottom nav (`Home`, `Orders`, `Products`, `Stock`, `Copilot` — rendered only when `isApproved`).
- **Approved Dashboard Content:** Store Open/Closed toggle, Owner Copilot quick modal, `Post Fresh Sabzi` shortcut, 5 KPI cards (`Today's sales`, `Orders received`, `Pending orders`, `Completed`, `Low-stock items`), top 4 active orders with one-tap status transitions, top 4 low/out-of-stock alerts, store performance metrics (completion/cancellation rate, avg prep time), and up to 2 recent customer reviews.
- **Seed Data Caveat:** For `AB-SHOP-100001`, KPIs add hardcoded seed baselines (`+₹11,168` revenue, `+23` completed orders, hardcoded `"+12% vs yesterday"`). Copilot restock modal silently hardcodes `+6` ghee & `+10` toor dal without naming them in the modal.

### 4.3 Order Management (`/owner/orders`)
- **Queue & Tabs:** `All active`, `New`, `Preparing`, `Ready for pickup`, `Completed`, `Cancelled` (with live counts).
- **Actions:** `Accept order` (`new→preparing`), `Reject` (`new→cancelled`), `Mark ready for pickup` (`preparing→ready`), `Cancel` (`preparing→cancelled`), `Mark collected` (`ready→collected`).
- **Stock Restoration:** Cancelling any non-cancelled order where `!stockRestored` automatically adds quantities back to `storeInventory` and logs a `stock-in` `StockMovement`.
- **Gaps:** Does **not** display `customerPhone`, `fulfillmentType` (pickup vs home delivery), or `deliveryAddressLabel` even though all three exist on `StoreOrder`. No cancel/no-show option once status reaches `ready`.

### 4.4 Product Management (`/owner/products`, `/new`, `/[id]/edit`)
- **Features:** Search by name/category/brand, view archived checkbox, create/edit SKU via shared `ProductForm.tsx`, Show/Hide toggle (`isAvailable`), Archive/Restore toggle (`isArchived`). No hard delete.
- **Fields:** `name`, `brand`, `category` (7 options), `packSize`, `description`, `price`, `purchaseCost` (owner-only), `stockQty`, `unit` (6 options), `image` (9 hardcoded presets — no upload), `isAvailable`. `minStockThreshold` is hardcoded to `5` on create and not editable.
- **Bug:** `updateProduct()` mutates the global canonical `Product` object across **all stores** instead of scoping canonical edits. `ProductForm.tsx` also exposes a dev `"Preview validation error"` button and falls back empty brand to `"Sharma Kirana"`.

### 4.5 Inventory Management (`/owner/inventory`)
- **Features:** 4 KPI cards (`Tracked active SKUs`, `Healthy`, `Low-stock alerts`, `Out of stock`), search, status dropdown (`All`/`Low`/`Out`), table sorted lowest-stock-first, `+ Add stock` / `Log wastage` / `Record stock / wastage` modal supporting `stock-in`, `stock-out`, and `wastage` with delta clamp (`>= 0`), and scoped `StockMovement` history ledger.
- **Gaps:** No automated low-stock notification emitted when stock drops below `minStockThreshold`; no empty state for `stockMovements`; header button opens modal even when store has 0 products.

### 4.6 Fresh Arrivals (`/owner/fresh-arrivals`)
- **Features:** Quick-add form creating a product with `isFreshArrival: true` (hardcoded `category: "fresh-sabzi"`, `unit: "kg"`, `packSize: "1 kg"`, `purchaseCost: 76%`), 3 preset photo options (no upload), inline edit price & qty (`0` sets unavailable), remove (`isFreshArrival: false`), and simulated `"Publish & notify customers"` button (displays banner only; creates **zero** `NotificationItem` entries).

### 4.7 Retailer Sales & Reports (`/owner/reports`, 1,111 lines)
- **Visualizations:** 4 KPI cards, `LineAreaChart` (Revenue trend, Area+Line / Line-only toggle), `DonutBreakdownChart` (Category revenue, clickable cross-filter), `HorizontalBarChart` (Top-selling products), `StackedBarChart` (Order completion), `ShoppingHeatmap` (Busy hours), Slow-moving risk list, Copilot intelligence cards, Regional Demand Intelligence, Inventory turnover & value summary, and Product-wise Sales & Purchasing table.
- **Real vs Hardcoded:** Non-seed shops compute KPIs/tables live from `ownerOrders` and `purchaseCost`. For seed shop `AB-SHOP-100001`, hardcoded baselines are added (`daily: 11168`, `weekly: 96450`, `monthly: 284900`, `quarterly: 842500`, `yearly: 3180000`) and `deltaLabel`, `avgOrderValue`, `avgItemsPerOrder`, `marginPct`, `sampleUnits`, and busy-hour matrix are hardcoded constants. **Daily trend buckets sum to `16,400+`, contradicting `dailyRev = 11,168`.** **Regional Demand Intelligence is 100% hardcoded** Indiranagar/Domlur data even for non-seed shops.
- **Filters & Exports:** `period`, `category`, `brand`, and donut cross-filter work. **`fromDate` and `toDate` inputs are completely unwired.** `Export CSV` downloads a real `.csv` file (no formula-injection neutralization). `Print / PDF` calls `window.print()` (`print:hidden` is only on the Print button, not sidebar/filters).

### 4.8 Retailer AI Copilot (`/owner/copilot`)
- **Implementation:** 100% simulated keyword matcher labeled `(Simulated UI)`. Supports 4 Hinglish quick-command chips, text input, fake mic button (triggers `"Toor dal ka stock 10 kg increase karo."`), 3-metric insight card, and a confirmation card that calls `adjustStock()` (`stock-in`).
- **Bugs:**
  - Hardcodes seed revenue `11924 + ...` (`+₹756` higher than Dashboard/Reports' `11168`) and completed orders `23 + ...` **even for non-seed shops** (isolation leak).
  - Always generates a `+10 kg toor dal` restock draft even on read-only queries (`"Aaj ki total sale batao."`). Never parses numeric quantities typed by the user.
  - Low-stock matcher requires both `"stock"` AND `"kam"`, missing English `"low stock"`.

### 4.9 Platform Verification Console (`/admin`)
- Dev-only simulator listing all `stores` with buttons to change `approvalStatus` (`Pending Verification`, `Under Review`, `Approved`, `Additional Information Required`, `Rejected`) plus optional note/reason.
- **Critical note:** **NOT protected by `RoleGuard` or `OwnerShell`** — accessible directly via `/admin` by anyone.
- **Auto-seed side effect:** Approving a store with 0 products automatically seeds the first 4 canonical products (`stockQty: 12`, `minStockThreshold: 5`).

---

## 5. Complete Route & Screen Inventory (All 35 Routes)

| Route | Screen Name | User Role | Purpose | Main Components | Key Interactions | Data Displayed | Status |
|---|---|---|---|---|---|---|---|
| `/` | Role Selection | Public / All | Dual-role entry gateway | `BrandLogo`, `AccountAvatar` | Continue as Customer/Retailer, Switch banner actions, Sign out | Role benefits, active session banner (`?switch=1`) | Functional prototype |
| `/admin` | Verification Console | Public *(unguarded)* | Dev-only retailer approval simulator | `BrandLogo` | Change store status (5 states), add rejection/info note | All stores, owner IDs, addresses, approval notes | Simulated (unguarded) |
| `/auth/customer` | Customer Auth Choice | Customer / Public | Choose Login vs Register | `RoleGuard`, `BrandLogo`, `AccountAvatar` | Links to login, register, retailer switch | Customer option cards | Functional prototype |
| `/auth/customer/login` | Customer Sign In | Customer / Public | Password or mock OTP login | `RoleGuard`, `BrandLogo` | Toggle mode, password eye, forgot notice, mock OTP request/autofill/verify, submit | Identifier, password/OTP, validation errors | Simulated auth |
| `/auth/customer/register` | Customer Registration | Customer / Public | 5-step onboarding wizard | `RoleGuard`, `BrandLogo` | Step navigation, password strength, mock OTP, address form, GPS/manual/skip location | Step progress, `AB-CUS-*` ID confirmation | Simulated OTP |
| `/auth/retailer` | Retailer Auth Choice | Retailer / Public | Choose Login vs Register | `RoleGuard`, `BrandLogo` | Links to `/owner/login`, register, customer switch | Retailer option cards | Functional prototype |
| `/auth/retailer/login` | Retailer Sign In (alias) | Retailer / Public | Re-exports `OwnerLoginPage` | `OwnerLoginPage` | Identical to `/owner/login` | Identical to `/owner/login` | Simulated auth |
| `/auth/retailer/register` | Retailer Onboarding | Retailer / Public | 8-step shop registration wizard | `RoleGuard`, `BrandLogo` | Multi-select types/categories, CSS map pin, base64 image uploads, GSTIN check, mock OTP, checkboxes | 8-step forms, image previews, review card, `AB-RET-*`/`AB-SHOP-*` IDs | Simulated OTP/map/uploads |
| `/home` | Customer Home | Customer | Storefront landing & discovery | `CustomerShell`, `ProductCard`, `StoreCard`, `ApnaBazaarAssistantAvatar`, Skeletons | Search, voice modal, store carousel scroll, category/product nav, add/heart | Hero, stores, 6 categories, recently viewed, fresh & staples | Functional prototype |
| `/catalogue` | Grocery Catalogue | Customer | Search, filter & sort SKUs | `CustomerShell`, `ProductCard`, `EmptyState`, `ProductCardSkeleton` | Search, category/price pills, in-stock/offers toggles, sort select, reset filters | Filtered canonical SKUs (14 seeded) | Functional prototype |
| `/products/[slug]` | Product Details | Customer | SKU detail & cross-store offers | `RoleGuard`, `StatusBadge`, `ProductCard`, `AccountAvatar` | Qty stepper, add to cart, add from other store, price alert, save, nav alternatives | Specs, cross-store table, alternatives, frequently bought | Functional prototype |
| `/stores` | Nearby Stores | Customer | Approved store directory | `CustomerShell`, `StoreCard`, `EmptyState`, `StoreCardSkeleton` | Search, area select, GPS button, 8 filter pills, store actions | Approved stores (4 seeded), distance, ratings, delivery | Simulated mock data |
| `/stores/[id]` | Store Detail | Customer | Store profile, catalog & reviews | `CustomerShell`, `QuantityStepper`, `EmptyState`, Skeleton | Store search, dept pills, set active store, save, add items, post star review | Store metadata, hours, scoped catalog, customer reviews | Functional prototype |
| `/cart` | Cart & Basket Compare | Customer | Shared cart, compare & split plan | `CustomerShell`, `QuantityStepper`, `EmptyState`, Skeleton | Qty edit, remove, clear, save as list, compare, switch store, confirm split, checkout | Line items, bill summary, store comparison table/cards, split plan | Functional prototype |
| `/checkout` | Checkout (Step 2/2) | Customer *(inline guard)* | Fulfillment, slot, demo payment | `EmptyState` | Edit contact, pickup/delivery toggle, address select, slot & payment radios, place order | Payable total, summary, delivery fee, slot | Simulated payment |
| `/order-confirmation` | Order Confirmation | Customer | Post-checkout receipt screen | `RoleGuard`, `BrandLogo` | Track order, continue shopping, download `.txt` receipt | Single/split order ID(s), totals, items | Functional prototype |
| `/orders` | Orders History | Customer | Past/active orders & price delta | `CustomerShell`, `OrderStatusBadge`, `EmptyState`, Skeleton | Reorder, Track, View Insights | Orders, live basket delta badges | Functional prototype |
| `/orders/[id]` | Order Tracking Detail | Customer | 5-step status timeline & actions | `RoleGuard`, `OrderStatusBadge`, `AccountAvatar` | Call shop (`tel:`), cancel (`new` only), download `.txt` receipt | Timeline, shop info, items, payment label | Functional prototype |
| `/account` | Customer Account | Customer | Profile, insights, lists, addresses | `CustomerShell`, `CustomerInsightsSection`, `AccountAvatar`, `QuantityStepper`, `OrderStatusBadge`, `EmptyState` | Language select, demo reset, toggle empty orders, address CRUD, favs, reorder, sign out | Profile, charts, addresses, fav stores, orders, saved staples | Functional prototype |
| `/lists` | Saved Shopping Lists | Customer | Reusable grocery lists CRUD | `CustomerShell`, `EmptyState` | Create, rename, delete, add/remove item, load to cart & compare | Lists, item counts, estimated live totals | Functional prototype |
| `/assistant` | Bazaar Buddy Chat | Customer *(inline guard)* | Simulated AI shopping assistant | `ApnaBazaarAssistantAvatar` | Prompt chips, text input, fake mic, language select (cosmetic), checkbox confirm, add to cart | Single query bubble, matched items, hardcoded prices | Simulated AI/voice |
| `/help` | Customer Help | Customer | FAQs, guides & issue form | `CustomerShell`, `ApnaBazaarAssistantAvatar` | Search FAQs, submit local issue form, jump to assistant | 4 FAQs, 3 guide cards, placeholder contact info | UI only / Partial |
| `/legal` | Legal & Policies | Customer | Draft customer policies | `CustomerShell` | Anchor navigation, back to help | 5 draft placeholder policy cards | UI only |
| `/owner/login` | Retailer Sign In | Retailer / Public | Password or mock OTP login | `RoleGuard`, `BrandLogo` | Toggle mode, demo quick-fill buttons, password/OTP login | Identifier, password/OTP, 5 demo retailer chips | Simulated auth |
| `/owner` | Retailer Dashboard | Retailer | Status view OR approved KPI hub | `OwnerShell`, `OrderStatusBadge`, `ApnaBazaarAssistantAvatar`, Skeleton | Toggle open/closed, Copilot modal + restock confirm, order actions, resubmit corrections | Approval status OR 5 KPIs, active orders, low stock, reviews | Functional prototype |
| `/owner/orders` | Order Management | Retailer | Pickup order queue & fulfillment | `OwnerShell`, `OrderStatusBadge`, Skeleton | 6 filter tabs, accept/reject/ready/cancel/collect | Order cards, status, slot, payment, items *(no phone/addr)* | Functional prototype |
| `/owner/products` | Product Management | Retailer | SKU table, margins & archive | `OwnerShell` | Search, show archived toggle, edit link, hide/show, archive/restore | SKU list, selling price, cost, stock, status badge | Functional prototype |
| `/owner/products/new` | Add New Product | Retailer | Create store SKU | `OwnerShell`, `ProductForm` | Preset image picker, form inputs, dev error preview, save | New product form | Functional prototype |
| `/owner/products/[id]/edit` | Edit Product | Retailer | Edit existing SKU | `OwnerShell`, `ProductForm`, `Suspense` | Same as `/new` | Pre-filled SKU form / Not found state | Functional prototype |
| `/owner/inventory` | Inventory Control | Retailer | Stock-in/out/wastage & ledger | `OwnerShell`, Skeleton | Search, status filter, `+ Add stock` / `Log wastage` modal | 4 KPIs, lowest-stock-first table, movement history | Functional prototype |
| `/owner/fresh-arrivals` | Fresh Arrivals | Retailer | Morning sabzi/fruit manager | `OwnerShell`, `EmptyState` | Preset photo select, add lot, inline edit, remove flag, simulated notify | Fresh arrivals grid, live/paused badge, stock | Functional (sim notify) |
| `/owner/reports` | Sales & Reports | Retailer | BI charts, demand & CSV export | `OwnerShell`, 5 Chart components, `ApnaBazaarAssistantAvatar`, `EmptyState`, Skeletons | Period/cat/brand filters, donut cross-filter, CSV export, print | KPIs, trends, donut, top/slow SKUs, heatmap, regional mock | Functional / Mixed mock |
| `/owner/copilot` | Owner AI Copilot | Retailer | Simulated business copilot | `OwnerShell`, `ApnaBazaarAssistantAvatar` | 4 Hinglish chips, text input, fake mic, confirm stock-in draft | 3-metric insight card, stock draft card | Simulated AI/voice |
| `/owner/settings` | Store Settings | Retailer | Shop profile & alert toggles | `OwnerShell` | Edit name/phone/address/hours/prep time/language/checkboxes, save | Settings form | Functional (partial fields) |
| `/owner/help` | Retailer Help | Retailer | Partner FAQs, policies & form | `OwnerShell` (`allowPendingAccess`) | Submit local problem ticket | 6 guidelines, 2 FAQs, 5 draft policies, placeholders | UI only / Partial |

*Total: **35 application routes** (plus Next.js default `_not-found`).*

---

## 6. Complete User Journeys (Step-by-Step + Friction Points)

1. **First-time Customer Registration:** `/` → *Continue as Customer* → `/auth/customer` → *Create a New Account* → `/auth/customer/register` (Step 1 Personal → Step 2 Mock OTP → Step 3 Address → Step 4 GPS/Manual/Skip Location → Step 5 Confirmation `AB-CUS-*`) → *Continue to Customer Storefront* → `/home`. *(Friction: OTP is dev-only; no duplicate mobile check; GPS hardcodes Indiranagar.)*
2. **Existing Customer Login:** `/` → `/auth/customer` → `/auth/customer/login` → Password (≥ 6 chars) or Mock OTP → `/home`. *(Friction: unknown identifiers silently auto-create a new customer instead of rejecting.)*
3. **Customer Shopping Journey:** `/home` → browse hero/carousel/categories/fresh/staples → add items via `ProductCard` → view cart badge → `/cart`.
4. **Product Search & Selection:** Search bar on `/home`/`/catalogue`/`/stores` → `/catalogue?q=...` → filter by category/price/offers/in-stock + sort → `/products/[slug]` → inspect cross-store offers & alternatives → `Add to cart`. *(Friction: header search says "or stores..." on `/home` but only searches products; adding from another store silently switches the entire basket's `selectedStoreId`.)*
5. **Cart & Checkout:** `/cart` → adjust quantities → *Compare Basket Prices* → choose single store OR *Confirm Split Basket Plan* → *Proceed to checkout* → `/checkout` → pick pickup/delivery, slot, UPI/Cash → *Place order* → `/order-confirmation?orderIds=...`. *(Friction: cart summary doesn't show delivery fees; checkout doesn't enforce `minOrderAmount` or require address when list is empty.)*
6. **Order Tracking:** `/order-confirmation` → *Track order status* → `/orders/[id]` (5-step timeline, call shop, cancel if `new`, download `.txt`). *(Friction: delivery orders still display pickup copy; Back link returns to `/account` instead of `/orders`.)*
7. **Customer Account Management:** `/account` → inspect insights/trends, switch language, add/set-default/delete addresses, manage favourites, reorder previous orders, or reset demo data. *(Friction: `headerRightSlot` hides standard utility icons on `/account`.)*
8. **Customer Logout:** Header `AccountMenu` → *Sign Out* → Confirmation modal → `logout()` → `/`.
9. **First-time Retailer Registration:** `/` → *Continue as Retailer* → `/auth/retailer` → `/auth/retailer/register` (Steps 1–8) → `Pending Verification` → `/owner` status dashboard → *(Admin visits `/admin` to Approve)* → `/owner` full dashboard unlocked. *(Friction: `weeklyClosingDay`/`acceptedPayments` dropped; `landmark` labeled `*` unvalidated; large photos risk silent `localStorage` quota failure.)*
10. **Existing Retailer Login:** `/` → `/auth/retailer` → `/owner/login` → Password/OTP or quick-fill demo button → `/owner`. *(Strict match required.)*
11. **Retailer Dashboard Usage:** `/owner` → toggle Open/Closed, scan 5 KPIs, accept/ready/collect top orders, check low-stock alerts, review feedback, or open Copilot restock modal. *(Friction: restock modal doesn't name which items/quantities it mutates.)*
12. **Order Fulfilment:** `/owner/orders` → filter tabs → Accept (`new→preparing`) → Mark ready (`preparing→ready`) → Mark collected (`ready→collected`), OR Reject/Cancel (auto-restores stock). *(Missing: customer phone and delivery address.)*
13. **Product Management:** `/owner/products` → search/archived toggle → `/owner/products/new` or `/[id]/edit` → edit pricing/cost/stock/preset photo → save / hide / archive. *(Bug: edits to canonical fields overwrite all stores.)*
14. **Inventory Management:** `/owner/inventory` → filter Low/Out → `+ Add stock` / `Log wastage` / `Record stock / wastage` → confirmation modal → `StockMovement` ledger updates. *(Missing: automated low-stock notification.)*
15. **Fresh Arrival Publishing:** `/owner/fresh-arrivals` → pick 1 of 3 preset photos → enter name/price/qty → publish → appears in customer `/home` Fresh section. *(Simulated: `"Publish & notify customers"` sends no notifications.)*
16. **Sales & Report Analysis:** `/owner/reports` → pick period/category/brand → click donut slice → inspect slow-movers & regional cards → Export CSV / Print. *(Broken: `fromDate`/`toDate` inputs do nothing; seed daily trend doesn't match KPI total.)*
17. **Retailer Account Management:** `/owner/settings` → edit shop metadata/hours/prep/alerts → Save. *(Missing: hydration sync + logo/photos/legal/delivery edits.)*
18. **Retailer Logout:** Sidebar/drawer *Sign out* OR `AccountMenu` → Confirmation modal → `logout()` → `/`.

---

## 7. Technical Architecture

### Tech Stack & Dependencies (`package.json`)
| Layer | Package / Version | Purpose |
|---|---|---|
| Framework | `next` `16.5.3` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`) | Routing, SSR/SSG/Partial Prerender |
| UI Runtime | `react` `19.3.1`, `react-dom` `19.3.1` | Component rendering |
| Language | `typescript` `^5` (`strict: true`, `@/*` → `./src/*`) | Type safety |
| Styling | `tailwindcss` `4.3.3` + `@tailwindcss/turbopack` `4.3.3` | Utility CSS + `@theme` design tokens |
| Icons | `lucide-react` `^1.94.0` | All UI icons (no Material Symbols) |
| Fonts | `next/font/google`: `Inter`, `Noto Sans Devanagari`, `Fragment Mono` | Typography |
| Linting | `eslint` `^10` + `eslint-config-next` `16.5.3` | Code quality |
| Charts / Animation / State / DB | **None installed** | Custom SVG/HTML charts, CSS `@keyframes`, React Context + `localStorage` |

### Project Config Highlights
- **`next.config.ts`:** `cacheComponents: true`, `partialPrefetching: true`, `experimental.turbopackPluginRuntimeStrategy: "forceWorkerThreads"`, Turbopack CSS loader rule, and locally added `allowedDevOrigins: ["10.103.75.130"]`.
- **`src/app/layout.tsx`:** Loads Google fonts into CSS variables, wraps app in `<StoreProvider>` and `<BrandedSplashOverlay />`.
- **No `src/app/api/`, no `middleware.ts`/`proxy.ts`, no `.env*` secrets.**
- **Assets:** `public/images/` holds 13 PNG files (`amul-cow-ghee-pack.png`, `assam-tea.png`, `atta-chakki.png`, `basmati-rice.png`, `cow-ghee.png`, `desi-tomatoes.png`, `hero-fresh-vegetables.png`, `mustard-oil.png`, `nashik-onions.png`, `oils-and-ghee.png`, `tata-tea-gold.png`, `toor-dal.png`, `turmeric-haldi.png`). `design-reference/` contains prior Google Stitch HTML/PNG reference exports.

### Source Organization (`src/` — 59 files, 23,207 lines)
- **`src/app/`** — 35 App Router pages grouped into root entry (`/`), `/admin`, `/auth/{customer,retailer}/*`, customer routes (`/home`, `/catalogue`, `/products/[slug]`, `/stores`, `/stores/[id]`, `/cart`, `/checkout`, `/order-confirmation`, `/orders`, `/orders/[id]`, `/account`, `/lists`, `/assistant`, `/help`, `/legal`), and retailer routes (`/owner`, `/owner/login`, `/owner/orders`, `/owner/products/*`, `/owner/inventory`, `/owner/fresh-arrivals`, `/owner/reports`, `/owner/copilot`, `/owner/settings`, `/owner/help`).
- **`src/context/StoreContext.tsx` (2,382 lines)** — Single monolithic state container, business logic engine, and `localStorage` persistence manager.
- **`src/data/mockData.ts` (1,549 lines)** — Seed datasets plus `compareBasketAcrossStores()` and `computeSplitBasketSuggestion()`.
- **`src/types/index.ts` (374 lines)** — Complete domain TypeScript types & interfaces.
- **`src/components/customer/`** — `CustomerShell.tsx` (946 lines: header, drawer, mobile nav, floating assistant, location modal), `CustomerInsightsSection.tsx` (521 lines), `ProductCard.tsx`, `StoreCard.tsx`, `VoiceAssistantModal.tsx`.
- **`src/components/owner/`** — `OwnerShell.tsx` (534 lines: sidebar, drawer, approval gate, mobile nav), `ProductForm.tsx` (425 lines).
- **`src/components/analytics/Charts.tsx` (484 lines)** — 5 reusable SVG/HTML chart primitives.
- **`src/components/ui/`** — 12 shared primitives (`AccountAvatar`, `AccountMenu`, `ApnaBazaarAssistantAvatar`, `BrandLogo`, `BrandedSplashScreen`, `EmptyState`, `MarketplaceFooters`, `NotificationPopover`, `QuantityStepper`, `RoleGuard`, `SkeletonLoaders`, `StatusBadge`).

---

## 8. Data Structures & Entities

### Entity Relationships
```mermaid
erDiagram
    CUSTOMER ||--o{ CUSTOMER_ADDRESS : has
    CUSTOMER ||--o{ STORE_ORDER : places
    CUSTOMER ||--o{ SHOPPING_LIST : saves
    RETAILER ||--|| STORE : owns
    STORE ||--o{ STORE_PRODUCT : lists
    PRODUCT ||--o{ STORE_PRODUCT : "priced at"
    STORE ||--o{ STORE_INVENTORY : tracks
    PRODUCT ||--o{ STORE_INVENTORY : "stocked at"
    STORE ||--o{ STORE_ORDER : fulfills
    STORE_ORDER ||--|{ ORDER_ITEM : contains
    STORE ||--o{ STOCK_MOVEMENT : logs
    STORE ||--o{ STORE_REVIEW : receives
```

### Core Types (`src/types/index.ts`)
| Entity / Type | Key Fields | Notes |
|---|---|---|
| `Customer` | `id` (`AB-CUS-*`), `fullName`, `initials`, `mobile`, `email?`, `preferredLanguage`, `addresses[]`, `location?`, `favouriteStoreIds[]`, `savedProductIds[]`, `createdAtLabel` | 1 seeded (`AB-CUS-100001`, Anjali Deshmukh). *Note: orders reference orphan IDs `AB-CUS-100002`–`100005`.* |
| `CustomerAddress` | `id`, `houseNumber`, `street`, `area`, `landmark?`, `city`, `state`, `pinCode`, `addressType` (`Home`/`Work`/`Other`), `isDefault?` | Embedded inside `Customer`. |
| `Retailer` | `id` (`AB-RET-*`), `shopId` (`AB-SHOP-*`), `ownerName`, `mobile`, `email`, `alternatePhone?`, `applicationStatus`, `rejectionReason?`, `additionalInfoNote?`, `submittedAtLabel` | 5 seeded (4 Approved, 1 Pending Verification). |
| `Store` | `id`, `retailerId`, `name`, `shortName`, `description`, `shopTypes[]`, `contactPhone`, `address{...}`, `coordinates`, `logoUrl?`, `photos[]`, `legalInfo{gstin?, pan?, fssaiNumber?, businessType, operatingHours}`, `offeredCategories[]`, `services{pickup/delivery}`, `minOrderAmount`, `deliveryRadiusKm`, `deliveryCharge`, `freeDeliveryAbove?`, `isOpen`, `rating?`, `reviewCount?`, `distanceKm`, `approvalStatus`, `isMockSeed?` | 5 seeded stores; `ShopPhoto` stores raw base64 `dataUrl`. |
| `Product` (Canonical) | `id`, `slug`, `name`, `brand`, `grade`, `category`, `categoryLabel`, `packSize`, `unit`, `mrp?`, `image?`, `fallbackIcon?`, `description`, `searchKeywords[]`, `popularityScore`, `frequentlyBoughtWith?` | 14 seeded SKUs across 7 category slugs (`dairy-bakery` missing from `INITIAL_CATEGORIES`). |
| `StoreProduct` | `id`, `storeId`, `productId`, `sellingPrice`, `purchaseCost`, `isAvailable`, `isArchived?`, `isFreshArrival?`, `freshArrivalPublishedAt?` | 50 seeded rows (14/11/11/14/0). Fresh arrivals are just flagged `StoreProduct` rows (no separate entity). |
| `StoreInventory` | `storeId`, `productId`, `stockQty`, `minStockThreshold`, `lastUpdatedAt` | 50 seeded rows matching `StoreProduct` 1:1. |
| `Cart` / `CartItem` | `items[{productId, quantity}]`, `selectedStoreId`, `splitPlanAccepted` | Default seed cart has 3 items at `AB-SHOP-100001`. |
| `StoreOrder` / `OrderItem` | `id` (`AB-*`), `storeId`, `storeName`, `customerId`, `customerName`, `customerPhone`, `fulfillmentType`, `deliveryAddressLabel?`, `pickupSlot`, `paymentMethod` (`upi`/`cash`), `paymentLabel`, `status` (`new`/`preparing`/`ready`/`collected`/`cancelled`), `items[]`, `subtotalMrp`, `discount`, `deliveryFee`, `total`, `stockRestored?`, `splitGroupId?` | 6 seeded orders (`new`: 2, `preparing`: 2, `ready`: 1, `collected`: 1). Payment has no separate table/transaction entity. |
| `StockMovement` | `id`, `storeId`, `productId`, `productName`, `type` (`stock-in`/`stock-out`/`wastage`/`order`), `quantityDelta`, `unitLabel`, `note`, `timestampLabel` | 2 seeded movements for `AB-SHOP-100001`. |
| `ShoppingList` | `id`, `name`, `items[{productId, quantity}]`, `updatedAtLabel` | 2 seeded lists. |
| `NotificationItem` | `id`, `role`, `title`, `message`, `type`, `timestampLabel`, `read`, `href?` | 4 seeded (2 customer, 2 retailer). Never emitted dynamically by actions. |
| `StoreReview` | `id`, `storeId`, `customerName`, `rating`, `comment`, `dateLabel`, `verifiedPurchase` | 4 seeded reviews. |
| `AuthSession` | `role`, `customerId`, `retailerId`, `shopId`, `rememberMe` | Single active role at a time. |

### Seeded Mock Stores Reference
| ID | Store Name | Status | Distance | Rating | Delivery Fee / Free Above / Min | Home Delivery |
|---|---|---|---|---|---|---|
| `AB-SHOP-100001` | Sharma Kirana & General Store | Approved | 0.4 km | 4.8 (142) | ₹15 / ₹500 / ₹100 | Yes |
| `AB-SHOP-100002` | Sri Lakshmi Provision Mart | Approved | 0.9 km | 4.6 (98) | ₹20 / ₹600 / ₹150 | Yes |
| `AB-SHOP-100003` | Annapurna Fresh & Staples | Approved | 1.3 km | 4.7 (74) | ₹0 / — / ₹50 | No (pickup only) |
| `AB-SHOP-100004` | Kaveri Supermart Express | Approved | 1.8 km | 4.5 (116) | ₹25 / ₹800 / ₹200 | Yes |
| `AB-SHOP-100005` | Gupta Kirana Mart | Pending Verification | 2.1 km | — | ₹0 / — / ₹0 | No |

---

## 9. Business Logic & Algorithms

### Implemented Business Logic (`StoreContext.tsx` & `mockData.ts`)
- **Pricing & Discounts:** `savings = mrp > sellingPrice ? mrp - sellingPrice : 0`. Badge priority: `isFreshArrival` → `"Fresh today"`, else `savings > 0` → `"Save ₹X"`.
- **Cart Totals:** `subtotalMrp = Σ(max(mrp, price) * qty)`, `total = Σ(price * qty)`, `discount = subtotalMrp - total`, **`deliveryFee` hardcoded to `0`** (delivery fee is only calculated later during `placeOrder` for single-store delivery). `minOrderAmount` is never enforced.
- **Basket Comparison (`compareBasketAcrossStores`):** Filters approved stores; checks `isAvailable && !isArchived && stockQty >= qty`. Computes `deliveryFee` using `freeDeliveryAbove`. Assigns badges among complete baskets (`Cheapest Basket` = lowest `pickupTotal`, `Nearest Store` = lowest `distanceKm`, `Best Overall Match` = lowest `pickupTotal + distanceKm * 18 - (rating ?? 4.5) * 10`). Sorts complete baskets first, then ascending `pickupTotal`.
- **Split-Basket (`computeSplitBasketSuggestion`):** Requires ≥ 2 items and ≥ 2 stores; greedily assigns each SKU to the cheapest in-stock approved store; returns `null` if any single SKU is unavailable everywhere; hardcodes `fulfillmentLabel: "Free in-store pickup"` and `charge: 0`.
- **Order Placement (`placeOrder`):** Generates sequential `AB-*` IDs starting after `1046`. Split orders generate one `StoreOrder` per store sharing `SPLIT-XXXX` (forced pickup). Deducts stock synchronously (`max(0, stockQty - qty)`), appends negative `order` `StockMovement` logs, clears cart, resets `splitPlanAccepted`. **Emits zero notifications.**
- **Order Status & Stock Restoration (`updateOrderStatus`):** No state-machine transition guard (any status can become any status); blocks cross-store retailer updates; on first transition to `cancelled` (`!stockRestored`), restores stock quantities and appends `stock-in` restoration logs. Sets `counterShelf: "Counter shelf A"` when marked `ready`. **Emits zero notifications.**
- **Role Separation:** `RoleGuard` blocks mismatched signed-in roles; `OwnerShell` additionally blocks unapproved retailers from all sub-routes except `/owner` and `/owner/help`. `loginOwner()` legacy wrapper falls back to `retailers[0]` if unmatched (unlike `loginRetailer()`).
- **Persistence:** Hydrates from `localStorage["apna-bazaar-marketplace-v2"]` on mount via `setTimeout(..., 0)` and writes the entire JSON state on every change (swallowing `QuotaExceededError`). `resetDemoData()` restores defaults and clears the key.
- **Language Switching:** Cycles `en` → `hi` → `hinglish` → `en`, **but only translates the header badge, `/home` hero title, and `/home` category labels (`hi` only).**

### Subtle Logic Bugs Discovered
- **React state mutation:** `applyShoppingListToCart` (`StoreContext.tsx:2138-2141`) mutates `existing.quantity += li.quantity` directly inside a shallow-copied array and does not clamp to stock.
- **Global product overwrite:** `updateProduct` (`StoreContext.tsx:1699-1713`) mutates shared canonical `Product` fields across **all** stores.
- **No low-stock notification triggers** in `placeOrder` or `adjustStock`.
- **Unfiltered fallback:** `getSimilarAlternatives` does not filter fallback offers by `approvedStores`.

---

## 10. Current UI & Design System (`src/app/globals.css`)

### Color Palette (`@theme` Tokens)
- **Brand Primary:** `#245C43` (Forest Green), Container `#C2FEDC`, On-Primary `#FFFFFF`
- **Brand Secondary:** `#6E9F63` (Sage Green), Container `#EAF3EB`, On-Secondary-Container `#23501E`
- **Accent:** `#E9B85A` (Turmeric Gold), Container `#FFEED7`, On-Accent-Container `#412D00`
- **Surfaces:** Background `#FAFAF6` (Warm Off-White), Surface `#FFFFFF`, Container `#F3F4EE`, Container-High `#EBF3E9`
- **Text & Borders:** On-Background/Surface `#252B27`, On-Surface-Variant `#414942`, Muted/Outline `#737B73`, Outline-Variant `#DCE5DD`
- **Semantic:** Error `#B9382C` / `#FFEDEA`, Success `#2E7D4F` / `#C2FFD2`, Warning `#997017` / `#FFEED7`

### Typography, Spacing, Radii, Elevation & Motion
- **Fonts:** `Inter` (display/headline/title/body/label), `Noto Sans Devanagari` (Hindi fallback), `Fragment Mono` (IDs/SKUs/OTPs).
- **Scale:** Display LG `30px` (mobile `24px`, 600), Headline LG `24px` (600), Headline MD `20px` (600), Title LG `17px` (600), Title MD `15px` (500), Body LG `16px`, Body MD `14px`, Body SM `13px`, Label LG `14px` / MD `13px` / SM `12px` (500), Mono MD `13px`.
- **Spacing:** `gutter-xs: 4px`, `sm: 8px`, `md: 12px`, `lg: 16px`, `xl: 24px`, `section: 28px`, `page-margin: 16px`.
- **Radii:** `sm: 4px`, `DEFAULT: 8px`, `md: 12px`, `lg: 16px`, `full: 9999px`.
- **Elevation:** Flat border-first aesthetic (`border-outline-variant`); floating surfaces use `floating-elevation` (`0 4px 16px rgba(37, 43, 39, 0.08)`).
- **Motion:** CSS durations (`100ms` state, `220ms` enter, `150ms` exit), shimmer skeleton (`skeleton-shimmer`), login splash orbit (`apna-orbit`, `apna-orbit-counter`), all respecting `prefers-reduced-motion`.

### Shared vs Divergent UI Patterns
- **Shared:** `BrandLogo`, `AccountAvatar`, `AccountMenu`, `NotificationPopover`, `ApnaBazaarAssistantAvatar`, `BrandedSplashOverlay`, `EmptyState`, `SkeletonLoaders`, `OrderStatusBadge`, `Charts.tsx`, `MarketplaceFooters.tsx`.
- **Customer Chrome:** Top sticky header + slide-out drawer + 5-tab mobile bottom nav (`Home`, `Stores`, `Browse`, `Cart`, `Account`) + floating Bazaar Buddy button (`bottom-20 right-4`).
- **Retailer Chrome:** Fixed 256px desktop sidebar (`lg+`) + top sticky header + mobile drawer + 5-tab mobile bottom nav (`Home`, `Orders`, `Products`, `Stock`, `Copilot`).
- **Visual Inconsistencies:**
  - `products/[slug]` and `orders/[id]` bypass `CustomerShell` and duplicate an inline bottom nav labeling tab 3 `"Catalogue"` instead of `"Browse"`.
  - `/cart` and `/account` replace the entire right header via `headerRightSlot`, removing notifications, language, cart, and account controls.
  - Currency formats mix `₹` in UI/insights exports with `INR` in `.txt` order receipts.
  - Retailer data tables use horizontal scrolling (`min-w-[540px]`–`740px`) with no mobile card view (unlike `/cart`'s responsive comparison cards).

---

## 11. Responsive & Mobile Status

### Confirmed Root Cause of Previous Mobile Login & Registration Failure
Captured directly in the earlier dev server log (`task-10.log`):
- Next.js 16 emitted: `⚠ Blocked cross-origin request to Next.js dev resource /_next/hmr from "10.103.75.130".`
- Because dev JS/HMR chunks were blocked on the phone's LAN origin, **React never hydrated on mobile**, causing `<Link>` tags to work as plain HTML links while `<form>` submit buttons fell back to native browser GET reloads (`GET /auth/customer/login?` ×12, `GET /auth/customer/register?` ×3).
- **Local fix already applied (uncommitted):** Added `allowedDevOrigins: ["10.103.75.130"]` to `next.config.ts`, restarted `next dev`, and confirmed **zero** blocked cross-origin warnings and active `[browser]` log streaming from the phone.

### Secondary Mobile Fixes Already Applied Locally (Uncommitted)
- `globals.css`: Added `touch-action: manipulation` on `button, a, [role="button"]` and a mobile-only (`<= 767px`) `font-size: 16px` rule on form inputs/selects/textareas to prevent iOS Safari focus auto-zoom.
- `auth/customer/login`, `owner/login`, `auth/customer/register`, `auth/retailer/register`: Added `isSubmitting` double-submit guards, `min-h-[44px]` targets, 44×44px password eye toggles, `autoComplete`/`inputMode`/`enterKeyHint`, scroll-to-top on wizard step change, stacked mobile footers, removed `new DataTransfer()` in retailer multi-photo upload, added `reader.onerror`.
- `AccountMenu.tsx` & `NotificationPopover.tsx`: Switched outside-click listener from `mousedown` to `pointerdown`, increased trigger hit areas to `40px+`.

### Remaining Mobile Risks & Issues to Address in Redesign
1. **Tables without mobile card fallbacks:** `/owner`, `/owner/products`, `/owner/inventory`, and `/owner/reports` require horizontal scrolling (`540px`–`740px` min-width).
2. **Small touch targets (< 44px):** `/lists` item delete/rename buttons, `/stores/[id]` star rating buttons (`p-1.5`), `ProductCard`/`StoreCard` heart buttons (`w-8 h-8`), `QuantityStepper` (`px-2.5 py-1`).
3. **Modals missing backdrop-click dismiss:** `LocationSelectorModal`, `VoiceAssistantModal`, and Sign Out confirmation modal only close via buttons or Escape.
4. **Floating Bazaar Buddy FAB overlap:** Fixed `bottom-20 right-4 z-20` floats directly over scrolling cards and CTAs on phones.
5. **Narrow header / step-bar crowding (320px–360px):** Tall 2-row sticky customer header on mobile; `/assistant` header title + language select; `retailer/register` 8-step bar (`grid-cols-4 md:grid-cols-8`); `OwnerShell` bottom nav `Orders (N)` label crowding.
6. **Print stylesheet gaps:** `OwnerShell` chrome and `/owner/reports` filters/CSV buttons are missing `print:hidden`.
7. **Unverified status:** Automated Chrome DevTools testing was blocked (remote debugging disabled on host), and **complete end-to-end physical testing on iPhone Safari and Android Chrome (360px–430px) has NOT yet been completed/signed off.**

---

## 12. Functionality Status Matrix

| Feature | Side | Current Status | Implementation | Missing Work |
|---|---|---|---|---|
| Role Selection & Switch Flow | Shared | Fully implemented in frontend prototype | `/` with `session` check | None for prototype |
| Customer Login (Password/OTP) | Customer | Simulated with mock data | Any 6+ char pwd; on-screen mock OTP; auto-creates unknown user | Real auth, strict matching, SMS OTP, password reset |
| Customer Registration (5 steps) | Customer | Simulated with mock data | Local state wizard → `localStorage` | Real backend account creation, real OTP, duplicate check, real GPS |
| Customer Home, Catalogue, Search, Sort | Customer | Fully implemented in frontend prototype | `INITIAL_PRODUCTS` + store overlay | Store search, backend indexing, more SKUs, `dairy-bakery` in home strip |
| Product Details & Cross-Store Offers | Customer | Fully implemented in frontend prototype | Canonical SKU offer join | Real 404 fallback, alert management UI |
| Store Discovery & Store Profiles | Customer | Simulated with mock data | 4 seeded approved stores | Real maps, dynamic distance calc, store-rating recompute |
| Cart, Basket Comparison & Split Plan | Customer | Fully implemented in frontend prototype | `compareBasketAcrossStores` & `computeSplitBasketSuggestion` | Display delivery total in `/cart`, delivery option for split plans, enforce `minOrderAmount` |
| Checkout & Payments | Customer | Simulated with mock data | Order creation + stock deduction | Real payment gateway (UPI/cards), address enforcement |
| Order Confirmation, Tracking & Reorder | Customer | Fully implemented in frontend prototype | Sequential IDs, 5-step timeline, `.txt` receipt | Fix delivery copy, real 404s, real-time push updates |
| Saved Addresses, Favourites & Lists | Customer | Fully implemented in frontend prototype | Full CRUD in `localStorage` | Quantity stepper in `/lists`, fix state mutation bug |
| Store Reviews | Customer | Partially implemented | Saves to `localStorage`, verifies collected order | Recompute store avg rating & review count |
| Price Alerts | Customer | Partially implemented | Boolean toggle + insights count | Dedicated alert list, target price, trigger notifications |
| Customer AI Assistant & Voice | Customer | Simulated with mock data | Substring keyword matching + fake mic | Real LLM, Devanagari Hindi parsing, `SpeechRecognition`, live pricing |
| Customer Spending Analytics | Customer | Partially implemented | Custom SVG/HTML charts + live orders + sample baselines | Live historical data, period filtering on all KPIs, donut cross-filtering |
| Multi-language (`en`/`hi`/`hinglish`) | Shared | Partially implemented | State toggle; translates 3 strings on `/home` | Full i18n dictionary across all routes |
| Retailer Login | Retailer | Simulated with mock data | Strict identifier match, mock OTP | Real auth, password hashing, SMS OTP |
| Retailer Onboarding (8 steps) | Retailer | Partially implemented | Wizard + base64 photos + mock OTP | Persist `weeklyClosingDay`/`acceptedPayments`, validate PAN/FSSAI/landmark/slots, real maps & S3 upload |
| Admin Verification Console | Shared/Dev | Simulated with mock data | `/admin` unguarded simulator | Admin auth/RBAC, audit logs, real review workflow |
| Retailer Dashboard & Approval Gate | Retailer | Fully implemented in frontend prototype | `OwnerShell` gating + 5 KPIs + queues | Remove hardcoded seed baselines, clarify restock modal SKUs |
| Retailer Order Management | Retailer | Fully implemented in frontend prototype | Tabbed queue, transitions, stock restore | Display phone/fulfillment/address, transition guard, ready→cancel option |
| Product CRUD & Archiving | Retailer | Fully implemented in frontend prototype | `ProductForm` + `StoreProduct` | Fix global canonical overwrite bug, real photo upload, editable threshold |
| Inventory Ledger & Wastage | Retailer | Fully implemented in frontend prototype | Modal + `StockMovement` history | Automated low-stock alerts, empty state |
| Fresh Arrivals | Retailer | Partially implemented | Flagged `StoreProduct` + 3 presets | Real photo upload, real customer push notifications |
| Retailer Sales & Reports | Retailer | Partially implemented | Custom charts + CSV export + mock baselines | Wire `fromDate`/`toDate`, fix daily sum mismatch, real regional data, CSV escaping, print styles |
| Retailer AI Copilot | Retailer | Simulated with mock data | Keyword matching + stock-in confirm | Real LLM, fix seed revenue leak, parse user quantities, match English queries |
| Retailer Settings | Retailer | Partially implemented | Basic metadata & toggles | Hydration sync, edit photos/legal/delivery/services |
| Notifications Centre | Shared | UI only / Simulated | 4 static seeded notifications | Emit live notifications on orders, status, low stock, fresh arrivals |
| Help, Legal & Support Tickets | Shared | UI only | Searchable FAQ + draft cards + local form | Real contact info, legal copy, ticket persistence |

---

## 13. Features That Must Be Preserved During the Google Stitch Redesign

### Must-Preserve Functional Checklist (Do NOT Remove or Break)
- [ ] Dual-role entry gateway (`/`) with `?switch=1` session banner and strict `RoleGuard` separation.
- [ ] Customer login (Password + OTP modes), 5-step registration wizard, and `AB-CUS-*` ID generation.
- [ ] Retailer login (strict match + quick-fill demo selector), 8-step onboarding wizard, `AB-RET-*`/`AB-SHOP-*` IDs, and `Pending Verification` → `Approved` marketplace visibility gate.
- [ ] Unapproved retailer Application Status Dashboard + resubmission form on `/owner`.
- [ ] `/admin` dev verification simulator (recommended to gate cleanly later).
- [ ] Canonical `Product` decoupled from per-store `StoreProduct` and `StoreInventory`.
- [ ] Complete-basket multi-store comparison (`Cheapest Basket`, `Nearest Store`, `Best Overall Match`) and confirmed Split-Basket planner (`splitGroupId`).
- [ ] Checkout pickup/delivery toggle, saved address selector, pickup slots, payment selector, and sequential `AB-*` order creation.
- [ ] Automatic stock deduction on `placeOrder` and automatic one-time stock restoration (`stockRestored`) on cancellation.
- [ ] Shopping lists CRUD + `Save as list` from cart + `Load into basket & compare`.
- [ ] Customer order history with live reorder price-delta badge + `.txt` receipt download.
- [ ] Product cross-store offers table, similar alternatives, frequently bought together, favourites, saved staples, price alert toggle, and verified-purchase store reviews.
- [ ] Retailer Order Management tabs + status actions, Product CRUD/archive/cost margin fields, Inventory `stock-in`/`stock-out`/`wastage` ledger, and Fresh Arrivals manager.
- [ ] Retailer Sales & Reports CSV export, print trigger, interactive donut cross-filter, slow-moving stock alerts, and assortment gap list.
- [ ] Explicit human confirmation step before AI assistants mutate cart or inventory.
- [ ] `localStorage` persistence key (`apna-bazaar-marketplace-v2`) and `resetDemoData()` demo control.

### Features Safe to Visually Reorganize in Google Stitch
- Customer header hierarchy (unify `/products/[slug]` and `/orders/[id]` into `CustomerShell`, restore utility icons on `/cart` and `/account`).
- Retailer data tables → responsive card lists on mobile.
- Multi-step onboarding progress bars → compact stepper / accordion summary on narrow phones.
- Floating Bazaar Buddy FAB → docked header/bottom-nav entry so it never covers CTAs.
- `/account` dense vertical stack → clean tabbed sections (`Profile`, `Insights`, `Addresses`, `Orders`, `Saved`).
- `/owner/reports` layout → cleaner visual hierarchy between live metrics, sample/forecast modules, and printable layout.

---

## 14. Missing Functionality & Known Bugs Summary

1. **No backend infrastructure:** Zero APIs, database, real auth, OTP/SMS, payments, cloud storage, maps, or LLM integration.
2. **Data integrity / logic bugs:**
   - `Bazaar Buddy` & `VoiceAssistantModal` show hardcoded prices/pack sizes (Basmati 5 kg shown as 1 kg/2 kg).
   - `Owner Copilot` leaks ₹11,924/23-order seed baseline to non-seed shops and always drafts a `+10 kg toor dal` restock.
   - `Owner Reports` daily trend sum contradicts KPI total; `fromDate`/`toDate` are unwired; regional intelligence is hardcoded; CSV lacks formula-injection escaping.
   - `updateProduct` overwrites shared canonical product fields across all stores.
   - `applyShoppingListToCart` mutates React state array in place.
   - `retailer/register` drops `weeklyClosingDay` and `acceptedPayments`, leaves `landmark *` & PAN/FSSAI unvalidated, and anchors map clicks to Indiranagar.
   - `products/[slug]`, `orders/[id]`, and `order-confirmation` silently fall back instead of showing Not Found states.
   - `orders/[id]` shows pickup copy for delivery orders and routes Back to `/account`.
   - `cartTotals.deliveryFee` is hardcoded to `0`; `checkout` skips `minOrderAmount` and empty-address validation.
   - `owner/orders` omits customer phone, fulfillment type, and delivery address.
   - `owner/settings` lacks post-hydration sync and edit fields for most onboarding data.
   - `CustomerShell` drawer has dead/misleading links (`Fruits`, `Salt`, `Personal care`).
   - `/admin` lacks auth/role guard.
   - `NotificationItem` list is static (no dynamic order/stock/fresh-arrival notifications emitted).
   - `language` toggle covers only 3 strings on `/home`.
   - Placeholder contact emails/phones in `/help`, `/owner/help`, `/legal`, and footers.

---

## 15. Additional Product Improvement Recommendations

| Recommendation | Who Benefits | Why It Matters | Phase |
|---|---|---|---|
| **Unified `CustomerShell` & responsive card tables** | Mobile Customers & Retailers | Eliminates horizontal table scrolling and inconsistent bottom-nav labels. | **Frontend Redesign (Stitch)** |
| **Delivery-aware Cart, Checkout & Order Tracking** | Customers & Retailers | Displays real delivery fees, free-delivery progress bar, `minOrderAmount` check, phone/address in retailer orders, and delivery timeline copy. | **Frontend Redesign (Stitch)** |
| **Full `en`/`hi`/`hinglish` i18n dictionary** | Mass-market Indian Users | Current toggle is cosmetic on almost every page. | **Frontend Redesign** (content) + **Backend** (catalog localization) |
| **WCAG-compliant touch targets & backdrop-close modals** | All Mobile Users | Ensures 44×44px controls, accessible contrast, keyboard trap, and predictable dismiss behavior. | **Frontend Redesign (Stitch)** |
| **Dedicated Price Alerts manager & dynamic notifications** | Customers & Retailers | Turns static toggles/bell badges into actionable restock, order, and price-drop alerts. | **Frontend UI** + **Backend Triggers** |
| **Interactive spending budgets & period-synced analytics** | Customers & Retailers | Fixing period filters/cross-filtering makes existing charts genuinely decision-ready. | **Frontend Redesign** + **Backend Aggregation** |
| **True Backend (Auth, DB, OTP, Payments, S3, Maps)** | Platform | Required before real users, real money, multi-device sync, and real shop verification. | **Future Backend Phase** |
| **Real LLM + Web Speech API / Whisper (incl. Devanagari)** | Customers & Retailers | Unlocks real Hindi/Hinglish voice ordering and accurate natural-language inventory commands. | **Future Backend Phase** |
| **Protected Admin Portal with Audit Trail** | Platform Ops | Replaces unguarded `/admin` simulator with real RBAC, document review, and approval history. | **Future Backend Phase** |
| **Demand Forecasting & Hyperlocal Trend Engine** | Retailers | Moves regional intelligence from hardcoded Indiranagar percentages to real aggregated PIN-code order demand. | **Future Backend Phase** |

---

## 16. Overall Development Status

**Apna Bazaar is a feature-rich, architecturally well-structured frontend marketplace prototype** — strong on domain modeling (canonical cross-store comparison, split-basket planning, stock movement ledger, dual-role isolation, and 8-step onboarding) and clearly scoped with realistic Indian *kirana* workflows.

- **Ready for Google Stitch redesign:** Yes. Every route, screen, entity, and workflow is completely mapped in this document.
- **Recommended redesign approach:** Redesign the visual system, mobile ergonomics, card-based tables, unified shells, and clearer live-vs-sample indicators **while keeping all 35 routes, `StoreContext` API contracts, business logic flows, and core checklists intact** — and fix the listed logic/data bugs before or alongside connecting a production backend.
- **Production readiness:** **Not yet production-ready** — requires a real backend, authentication/OTP, payments, maps, media storage, AI/voice APIs, admin RBAC, and verified end-to-end QA on physical iOS and Android devices.
