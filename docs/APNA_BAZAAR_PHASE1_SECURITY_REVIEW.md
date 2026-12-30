# Apna Bazaar — Phase 1 Security Review & Migration Readiness Report

> **Date:** 2026-12-30  
> **Scope:** Offline review of `prisma/schema.prisma`, `prisma/supabase_rls.sql`, `prisma/migrations/000001_init/migration.sql`, `prisma/seed.ts`, `src/lib/db.ts`, `src/lib/money.ts`, `src/lib/env.server.ts`, `.env.example`, and `package.json`.  
> **Live DB Status:** **No Supabase project created or modified.** Zero SQL executed against any live database.

---

## 1. Security Findings Discovered & Fixed in This Review

| Severity | Finding | Fix Applied |
|---|---|---|
| **High** | `anon` users querying `stores`, `store_photos`, and `store_products` previously evaluated policies calling `app_private.owns_store()` / `app_private.has_app_role()`, which are revoked from `anon` — risking `ERROR: permission denied for schema app_private`. | Split public-read policies cleanly into **`TO anon`** (strictly `APPROVED` / active checks, zero `app_private.*` calls) and **`TO authenticated`** (adds owner/admin visibility). |
| **High** | `support_messages` and `ai_messages` `FOR ALL` policies lacked explicit `WITH CHECK (...)` clauses, allowing potential cross-ticket / cross-conversation `INSERT`/`UPDATE`. | Added matching `WITH CHECK` predicates verifying ownership of the parent `support_tickets` / `ai_conversations` row. |
| **Medium** | `store_business_hours`, `store_service_areas`, and `store_payment_methods` allowed public reads even for unapproved/pending stores. | Restricted `anon` SELECT policies to stores with `approval_status = 'APPROVED'`; authenticated owners/admins retain access to their own stores. |
| **Medium** | `store_products.purchase_cost_paise` (retailer wholesale cost) could be selected by anonymous PostgREST callers since Postgres RLS is row-level, not column-level. | Added `REVOKE SELECT (purchase_cost_paise) ON public.store_products FROM anon;` and documented that server API DTOs must omit cost fields for customers. |
| **Medium** | Policies lacked explicit `TO anon` / `TO authenticated` clauses. | Added explicit role clauses to every policy (never using deprecated `auth.role()`). |
| **Medium** | `prisma/seed.ts` could run accidentally in production if invoked against a production `DATABASE_URL`. | Added strict production guard throwing immediately if `NODE_ENV === "production"` unless `ALLOW_PROD_SEED === "true"`. |
| **Medium** | Only `prisma db push` was documented for schema setup (insufficient for versioned production migrations). | Generated committed baseline migration `prisma/migrations/000001_init/migration.sql` (1,295 lines) + `prisma/migrations/migration_lock.toml` using offline `prisma migrate diff`. |
| **Low** | `shopping_list_items` lacked a `CHECK (quantity > 0)` constraint, and `order_items` lacked `mrp_paise >= 0`. | Added both constraints to `prisma/supabase_rls.sql`. |

---

## 2. Security Audit Checklist (All 46 Models)

- **RLS Coverage:** `46 / 46` tables in `public` have `ENABLE ROW LEVEL SECURITY`.
- **Customer Data Isolation:** `customer_profiles`, `customer_addresses`, `carts`, `cart_items`, `shopping_lists`, `shopping_list_items`, `customer_favourites`, `price_alerts`, `recently_viewed_products`, `notifications`, `notification_preferences`, `support_tickets`, `support_messages`, `ai_conversations`, `ai_messages`, and `ai_tool_execution_logs` are strictly scoped to the owning user/customer (or `admin`).
- **Retailer / Store Isolation:** `retailer_profiles`, `retailers`, `stores`, `store_photos`, `store_business_hours`, `store_service_areas`, `store_payment_methods`, `store_products`, `store_inventory`, `stock_movements`, `inventory_movements`, `inventory_adjustments`, `inventory_wastage`, and `store_approval_logs` are strictly scoped via `app_private.owns_store(store_id)`.
- **Role Escalation Prevention:** Users can `SELECT` their own `user_roles` rows only; `INSERT`/`UPDATE`/`DELETE` on `user_roles` and `INSERT` on `store_approval_logs` are restricted to `admin`.
- **SECURITY DEFINER Hygiene:** All 5 `SECURITY DEFINER` functions (`recalculate_store_rating`, `current_app_user_id`, `has_app_role`, `owns_store`, `current_customer_id`) live in non-exposed schema **`app_private`**, lock `SET search_path = ''`, wrap `(SELECT auth.uid())`, revoke `EXECUTE` from `PUBLIC`, and grant only to `authenticated`.
- **Service-Role Key Exposure:** Confirmed `SUPABASE_SERVICE_ROLE_KEY` appears **only** in `.env.example` (never prefixed with `NEXT_PUBLIC_`, zero usage in any client component or `src/` file).
- **Ledger Integrity:** `stock_movements`, `inventory_movements`, `inventory_adjustments`, `inventory_wastage`, `orders`, `order_items`, `payments`, `payment_events`, and `refunds` are read-only via RLS for end users; mutations happen strictly inside trusted server-side atomic transactions.
- **No Plaintext Credentials:** Zero password hashes or raw OTP columns exist in application tables.

---

## 3. Version-Controlled Production Migration Strategy

Do **not** rely on `prisma db push` in production. Follow this sequential workflow once your Supabase project is ready:

1. **Initial bootstrap (new empty Supabase database):**
   ```bash
   npx prisma migrate deploy
   # Then run prisma/supabase_rls.sql in Supabase SQL Editor (or wrap as a subsequent migration)
   ```
2. **Subsequent schema changes (local dev → prod):**
   ```bash
   # Edit prisma/schema.prisma
   npx prisma migrate dev --name <descriptive_name>
   # Review generated SQL, commit migration folder, then in CI/CD / prod:
   npx prisma migrate deploy
   ```
3. **Rule:** Never run `migrate dev`, `migrate reset`, or `db push --force-reset` against production or any unrelated project (such as `shakti-production`).

---

## 4. Seed Safety Verification (`prisma/seed.ts`)

- **Repeatable / Idempotent:** Uses `upsert` for categories, brands, products, users, profiles, roles, retailers, stores, payment methods, `store_products`, and `store_inventory`, plus count/existence guards before creating addresses, orders, lists, reviews, movements, and notifications.
- **Production Safety Guard:** Aborts immediately if `NODE_ENV === "production"` unless `ALLOW_PROD_SEED=true`.
- **Sample Identification:** Seeded stores explicitly set `isMockSeed: true` (`is_mock_seed`).
- **No Fake Auth Credentials:** Seeded `users` have `authProviderId: null`, zero passwords, and zero OTPs.
- **FK Integrity:** Maps legacy IDs (`prod-*`, `AB-SHOP-*`, `AB-CUS-*`, `AB-RET-*`) to generated UUIDs in memory during seeding. Includes `dairy-bakery` category so `prod-milk` satisfies FK constraints.

---

## 5. Remaining Live Database Tests (Required After Creating Supabase Project)

1. Apply `000001_init/migration.sql` + `prisma/supabase_rls.sql` on a fresh `ap-south-1` Supabase project.
2. Run **Supabase Security Advisors** (`get_advisors` / `supabase db advisors`) and confirm **0 errors** / address any warnings.
3. Run `npx tsx prisma/seed.ts` **twice** and confirm row counts remain identical (idempotency test).
4. Test as **`anon`**: verify `APPROVED` stores/products are readable, `PENDING_VERIFICATION` store (`AB-SHOP-100005`) is hidden, `purchase_cost_paise` is blocked, and private tables return 0 rows / denied.
5. Test as **Customer A vs Customer B**: confirm zero cross-customer reads/writes on addresses, carts, orders, lists, notifications, tickets, and AI conversations.
6. Test as **Retailer A vs Retailer B**: confirm zero cross-store edits/reads on `store_products`, `store_inventory`, `orders`, and `stock_movements`.
7. Test `CHECK` constraints: negative `stock_qty` insert/update must fail; `rating = 6` must fail; `order_items.quantity = 0` must fail.
8. Test `trg_store_reviews_recalc`: inserting/deleting a review updates `stores.rating_avg` and `stores.review_count`.
