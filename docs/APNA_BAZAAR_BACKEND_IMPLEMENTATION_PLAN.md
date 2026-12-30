# Apna Bazaar — Backend & Production Implementation Plan

> **Companion to:** [APNA_BAZAAR_PHASE0_AUDIT.md](./APNA_BAZAAR_PHASE0_AUDIT.md)  
> **Objective:** Transition Apna Bazaar from its signed-off frontend prototype (`3881718`) to a secure, scalable, multi-user production platform on **Next.js 16 + PostgreSQL (Supabase)** while keeping the existing Stitch UI and `StoreContext` public API contract intact.

---

## 1. Target Production Architecture

```text
Mobile / Desktop Browser (Next.js 16 React 19 UI — unchanged Stitch design)
        │
        ▼  HTTPS + HttpOnly Session Cookie
Next.js Route Handlers (src/app/api/**) / Server Actions
        ├── Auth & RBAC Middleware (customer | retailer | admin)
        ├── Zod Input Validation & Rate Limiting
        ├── Server-Authoritative Pricing, Comparison & Order Transactions
        ├── AI Tool-Calling Proxy (/api/assistant/chat)
        └── Payment & SMS Webhooks (/api/webhooks/**)
        │
        ├──► PostgreSQL (Supabase) + Row Level Security (RLS) + PostGIS
        ├──► Supabase Storage / Cloudinary (Signed Direct Image Uploads)
        ├──► MSG91 / Twilio (India DLT-approved OTP & Order SMS)
        ├──► Razorpay (UPI / Cards / Refunds + Webhook Verification)
        ├──► Firebase Cloud Messaging / WhatsApp Business API
        └──► Gemini API (LLM Tool Calling) + Sarvam AI / Whisper (Indic STT)
```

---

## 2. Database Architecture (PostgreSQL)

Normalize all entities from `src/types/index.ts` using UUID primary keys (keeping human-readable unique business codes like `AB-CUS-100001`, `AB-RET-100001`, `AB-SHOP-100001`, `AB-1047` via Postgres sequences):

| Table | Purpose & Key Columns |
|---|---|
| `users` | `id`, `role` (`customer`/`retailer`/`admin`), `phone` (unique), `email` (unique nullable), `password_hash` (nullable for OTP-only), `is_verified`, `created_at` |
| `otp_codes` | `id`, `identifier`, `code_hash`, `purpose`, `expires_at`, `attempts`, `consumed_at` |
| `customers` | `user_id` (PK/FK), `customer_code` (`AB-CUS-*`), `full_name`, `preferred_language` |
| `customer_addresses` | `id`, `customer_id`, `house_number`, `street`, `area`, `landmark`, `city`, `state`, `pin_code`, `address_type`, `lat`, `lng`, `is_default` |
| `retailers` | `user_id` (PK/FK), `retailer_code` (`AB-RET-*`), `owner_name`, `alternate_phone` |
| `stores` | `id`, `store_code` (`AB-SHOP-*`), `retailer_id` (unique FK), `name`, `description`, `shop_types[]`, `contact_phone`, `contact_email`, `address_*`, `location GEOGRAPHY(Point)` (PostGIS), `logo_url`, `legal_info` JSONB (`gstin`, `pan`, `fssai`, `business_type`), `weekly_closing_day`, `accepted_payments[]`, `operating_hours`, `services` JSONB, `min_order_amount`, `delivery_radius_km`, `delivery_charge`, `free_delivery_above`, `is_open`, `approval_status`, `rating_avg`, `review_count` |
| `store_photos` | `id`, `store_id`, `slot_key` (`exterior`/`interior`/`shelves`/`display`/`extra`), `storage_path`, `url`, `mime_type`, `size_bytes` |
| `store_approval_logs` | `id`, `store_id`, `admin_user_id`, `from_status`, `to_status`, `note`, `created_at` |
| `categories` | `id`, `slug` (unique), `name`, `hindi_name`, `image_url`, `sort_order` |
| `products` *(Canonical)* | `id`, `slug` (unique), `name`, `brand`, `grade`, `category_id`, `pack_size`, `unit`, `mrp_paise`, `image_url`, `description`, `search_keywords[]`, `is_global_verified`, `created_by_store_id` (nullable) |
| `store_products` | `id`, `store_id`, `product_id`, `selling_price_paise`, `purchase_cost_paise`, `is_available`, `is_archived`, `is_fresh_arrival`, `fresh_arrival_published_at`, `custom_description`, UNIQUE(`store_id`, `product_id`) |
| `store_inventory` | `store_id`, `product_id`, `stock_qty NUMERIC(10,2) CHECK (stock_qty >= 0)`, `min_stock_threshold`, `updated_at`, PK(`store_id`, `product_id`) |
| `carts` / `cart_items` | Server-synced active cart per `customer_id`, `selected_store_id`, `split_plan_accepted`, item quantities |
| `orders` | `id`, `order_code` (`AB-*`), `split_group_id` (nullable), `store_id`, `customer_id`, `customer_name`, `customer_phone`, `fulfillment_type`, `delivery_address_snapshot` JSONB, `pickup_slot`, `payment_method`, `payment_status`, `status`, `subtotal_mrp_paise`, `discount_paise`, `delivery_fee_paise`, `total_paise`, `stock_restored`, `counter_shelf`, `created_at` |
| `order_items` | `id`, `order_id`, `product_id`, `name_snapshot`, `pack_size_snapshot`, `quantity`, `unit_price_paise`, `mrp_paise` |
| `payments` | `id`, `order_id` / `split_group_id`, `provider` (`razorpay`/`cash`), `provider_order_id`, `provider_payment_id`, `amount_paise`, `status`, `raw_webhook` JSONB |
| `stock_movements` | `id`, `store_id`, `product_id`, `order_id` (nullable), `type`, `quantity_delta`, `unit_label`, `note`, `actor_user_id`, `created_at` |
| `shopping_lists` / `items` | Saved customer lists & item quantities |
| `store_reviews` | `id`, `store_id`, `customer_id`, `order_id`, `rating CHECK (1..5)`, `comment`, `verified_purchase`, `created_at` |
| `price_alerts` / `favourites` | Watchlists for products and stores |
| `notifications` | `id`, `user_id`, `role`, `type`, `title`, `message`, `href`, `read_at`, `created_at` |
| `support_tickets` | `id`, `user_id`, `role`, `category`, `details`, `status`, `created_at` |

> **Money rule:** Store all currency amounts as **integer paise** (`1 INR = 100 paise`) to prevent floating-point rounding errors.

---

## 3. Multi-Store Data Isolation & Role Security

- **PostgreSQL Row Level Security (RLS)** enabled on every table:
  - `stores`: Public `SELECT` only where `approval_status = 'Approved'`; `UPDATE` only by owning `retailer_id` or `admin`.
  - `store_products` / `store_inventory` / `stock_movements`: Retailers can only mutate rows matching their own `store_id`. `purchase_cost_paise` is **never** returned in public/customer API responses.
  - `products` (canonical): Retailers can create custom SKUs scoped to their shop; editing a canonical master SKU shared by multiple stores requires **admin** or auto-creates a store-local override.
  - `orders`: Customers read/create/cancel(`new` only) their own orders; retailers read/transition only their own `store_id`.
  - `/admin` & `/api/admin/**`: Strict server-side `role === 'admin'` verification — never rely on client-side hiding.

---

## 4. Authentication & OTP Architecture

1. **Primary Login:** Mobile OTP via **MSG91 / Twilio** (requires India **DLT sender ID + template approval** — start early!).
2. **Optional Email/Password:** `argon2id` or `bcrypt` hashed passwords, strict match (remove auto-account creation from `loginCustomer` and fallback from `loginOwner`).
3. **Sessions:** HttpOnly, `Secure`, `SameSite=Lax` cookies managed by Supabase Auth / Auth.js.
4. **Rate Limiting:** Upstash Redis / DB sliding window (max 5 OTP requests / 15 min per phone/IP; max 5 verify attempts per OTP; 10-min expiry).

---

## 5. Preserving `StoreContext` Contract (Zero-Rewrite Frontend Migration)

Keep the exported `useStore()` interface (`StoreContextValue`) intact and replace internals phase by phase:
1. Create typed API client module `src/lib/api/*.ts` matching `StoreContext` actions.
2. Back read state with **TanStack Query** (caching, refetching, stale-while-revalidate, error states).
3. Keep `optimistic` updates for harmless toggles (`toggleFavouriteStore`, `toggleSavedProduct`, `markNotificationRead`) with rollback on failure.
4. Always rely on **server responses** for prices, `cartTotals`, `basketComparisons`, `placeOrder`, `updateOrderStatus`, and `adjustStock`.
5. Keep `src/types/index.ts` as the shared DTO contract, mapping paise ↔ INR in a single serializer layer.

---

## 6. Atomic Transaction Design

### Order Placement (`POST /api/orders`)
Runs inside a single `BEGIN ... COMMIT` PostgreSQL transaction:
1. Verify customer session & store `is_open` + `approval_status = 'Approved'`.
2. Recompute item prices from DB (never trust client totals).
3. Validate `fulfillment_type`:
   - If `delivery`: verify `services.homeDelivery`, valid `address_id`, `distance <= deliveryRadiusKm`, and `itemsTotal >= minOrderAmount`.
   - If `pickup`: verify `pickup_available` and `pickup_slot`.
4. `SELECT ... FOR UPDATE` on `store_inventory` rows; abort with HTTP `409 Conflict` if `stock_qty < requested_qty`.
5. Deduct `store_inventory`, insert `orders` + `order_items` + negative `stock_movements`, clear `cart_items`, insert retailer `notifications` row.
6. `COMMIT`. (For prepaid UPI, mark `payment_status = 'awaiting_payment'` and finalize via Razorpay webhook.)

### Order Cancellation (`POST /api/orders/[id]/cancel`)
Runs inside a single `BEGIN ... COMMIT` transaction:
1. Validate allowed transition (`new` or `preparing` → `cancelled`; block `collected`/`cancelled`).
2. Guard idempotency via `WHERE stock_restored = FALSE`.
3. Update `status = 'cancelled', stock_restored = TRUE`, add quantities back to `store_inventory`, insert positive `stock_movements` (`type = 'stock-in'`), trigger Razorpay refund if prepaid, insert notification.

---

## 7. API Route Surface (`src/app/api/**`)

- **Auth:** `/api/auth/otp/request`, `/api/auth/otp/verify`, `/api/auth/login`, `/api/auth/register/customer`, `/api/auth/register/retailer`, `/api/auth/logout`, `/api/auth/me`
- **Public / Customer:** `/api/stores`, `/api/stores/[id]`, `/api/stores/[id]/reviews`, `/api/products`, `/api/products/[slug]`, `/api/cart`, `/api/cart/compare`, `/api/orders`, `/api/orders/[id]`, `/api/orders/[id]/cancel`, `/api/lists`, `/api/addresses`, `/api/favourites`, `/api/price-alerts`, `/api/insights/customer`
- **Retailer:** `/api/owner/dashboard`, `/api/owner/orders`, `/api/owner/orders/[id]/status`, `/api/owner/products`, `/api/owner/products/[id]`, `/api/owner/inventory/adjust`, `/api/owner/fresh-arrivals`, `/api/owner/reports`, `/api/owner/settings`, `/api/owner/uploads/sign`
- **Admin:** `/api/admin/stores`, `/api/admin/stores/[id]/status`
- **Integrations:** `/api/payments/razorpay/order`, `/api/webhooks/razorpay`, `/api/notifications`, `/api/assistant/chat`, `/api/support/tickets`

---

## 8. Cloud Media Storage, Maps, Payments & Notifications

- **Storage:** Signed direct browser uploads to **Supabase Storage** or **Cloudflare R2** (`image/jpeg`, `image/png`, `image/webp`, max 5 MB, server-verified MIME & size). Replace base64 `dataUrl` completely. Store retailer legal/shop photos in private bucket served via signed URLs to `/admin`.
- **Maps & Geo:** **Google Maps Platform** or **Mappls (MapmyIndia)** for interactive retailer pin-drop & customer reverse geocoding; **PostGIS `ST_Distance`** for accurate nearest-store ranking & delivery radius validation.
- **Payments:** **Razorpay Orders API** + webhook HMAC-SHA256 verification (`X-Razorpay-Signature`). Keep Cash at Pickup / COD toggle.
- **Notifications:** **FCM** (web/mobile push), **MSG91 / WhatsApp Business API** (order updates), **Resend** (email receipts). Emit real events from transactions/outbox table.

---

## 9. Production AI Assistants & Voice (`/api/assistant/chat`)

- Replace keyword matching in `src/lib/assistantLogic.ts` with **Gemini API tool calling** (strict per-role tool allowlist):
  - **Customer tools:** `search_products`, `compare_basket`, `get_order_status`, `suggest_cart_items`.
  - **Retailer tools:** `get_today_sales`, `get_low_stock`, `get_top_products`, `draft_stock_adjustment` (requires explicit user confirmation before committing via `/api/owner/inventory/adjust`).
- **Voice STT:** Browser Web Speech API over HTTPS + **Sarvam AI / Whisper** server fallback (`/api/assistant/transcribe`) for Hindi, Hinglish, Urdu, Bhojpuri, Maithili, and noisy kirana counters.
- Enforce per-user rate limits, conversation logging (no sensitive PII in prompts), and prompt-injection defense.

---

## 10. Deployment, Observability & Recommended Phase Order

- **Hosting:** **Vercel** (Mumbai `bom1` region, automatic HTTPS for mobile mic/GPS/PWA).
- **Database:** **Supabase PostgreSQL** (`ap-south-1` Mumbai, daily automated backups, PITR on Pro).
- **Monitoring:** **Sentry** (Next.js SDK), structured server logs, uptime checks.
- **Testing:** Add **Vitest** (unit tests for pricing/comparison/validation) + **Playwright** (E2E Customer, Retailer, Cross-Role Security tests).
- **Mobile Distribution:** PWA (`manifest.json` + service worker) → **Capacitor** wrapper for Play Store / App Store.

### Execution Order
1. **Phase 1:** Supabase PostgreSQL schema + Prisma/Drizzle migrations + seed script.
2. **Phase 2:** Real Auth, OTP (MSG91), HttpOnly sessions, and RBAC (locking `/admin`).
3. **Phase 3:** Cloud image uploads + PostGIS location/distance + real maps.
4. **Phase 4:** Wire `StoreContext` internals to real APIs (fixing `updateProduct`, `minOrderAmount`, delivery address check, retailer order phone/address, reports date filters, CSV escaping).
5. **Phase 5:** Razorpay payments/webhooks + live notifications.
6. **Phase 6:** Gemini tool-calling AI & Indic STT voice backend.
7. **Phase 7:** Vercel production launch, DPDP-compliant legal docs, Sentry, Playwright E2E, and PWA/Capacitor packaging.
