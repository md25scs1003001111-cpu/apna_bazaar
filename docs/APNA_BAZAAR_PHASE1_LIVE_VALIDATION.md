# Apna Bazaar — Phase 1 Live Database Validation Report

> **Date:** 2026-12-30  
> **Scope:** Live development database validation for **Phase 1** only. Phase 2 has **not** started.  
> **Git Baseline:** `09a5f47` (`feat: establish Apna Bazaar PostgreSQL database foundation`)  
> **Secrets Policy:** Zero passwords, connection strings, API keys, or service-role secrets appear in this report or in Git.

---

## 1. Supabase Project Details

- **Project Name:** `apna-bazaar-development`
- **Project Ref:** `snobhkhoupiwhsntxvjp`
- **Organization:** `md25scs1003001111-cpu's Org` (`vlstxfkxbboltmyufkvh`)
- **Region:** Mumbai (`ap-south-1`)
- **Plan / Tier:** Free Tier (`tier_free`, **\$0/month**)
- **PostgreSQL Engine:** `17.12.0.012` (`ga`)
- **Project Status:** `ACTIVE_HEALTHY`
- **Existing `shakti-production` (`pnkjnowqmxqquedqrkah`):** **Untouched** (no mutating or database calls were ever made against it; after creation, MCP project visibility showed only `apna-bazaar-development`).

---

## 2. Local Environment Configuration

- Created local [.env.local](file:///Users/zeeshan/shop/.env.local) (excluded from Git via `.gitignore:34:.env*`, confirmed via `git check-ignore -v .env.local`).
- Populated `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for `apna-bazaar-development`.
- Left `DATABASE_URL`, `DIRECT_URL` (`<DB_PASSWORD>`), and `SUPABASE_SERVICE_ROLE_KEY` as placeholders — Supabase MCP `create_project` does not expose the DB password or service-role key. Copy those directly from Supabase Dashboard → Project Settings into `.env.local` without committing them.

---

## 3. Migrations Applied & Schema Verification

Applied sequentially via Supabase migration tracking (`supabase_migrations.schema_migrations`) — no `prisma db push`:

| Version | Migration Name | Source |
|---|---|---|
| `20261230062317` | `init_schema` | [prisma/migrations/000001_init/migration.sql](file:///Users/zeeshan/shop/prisma/migrations/000001_init/migration.sql) |
| `20261230062344` | `rls_constraints_triggers` | [prisma/supabase_rls.sql](file:///Users/zeeshan/shop/prisma/supabase_rls.sql) (including `trg_stores_protect_admin_fields`) |
| `20261230062432` | `harden_anon_column_and_pg_trgm` | Moved `pg_trgm` to `extensions` schema + replaced ineffective column-only revoke with table-level `REVOKE ALL` + safe-column `GRANT SELECT` for `anon` on `public.store_products` |

> **Sync note for Prisma CLI:** Once `<DB_PASSWORD>` is added to `.env.local`, run `npx prisma migrate resolve --applied 000001_init` so Prisma's `_prisma_migrations` table marks the baseline schema migration as already applied (do **not** re-run `000001_init`).

### Live Database Object Counts (`public` schema)

| Object Type | Expected | Live Verified |
|---|---|---|
| Base tables | 46 | **46** |
| Tables with RLS enabled | 46 | **46** |
| RLS policies (`CREATE POLICY`) | 62 | **62** |
| Enums | 14 | **14** |
| Indexes (incl. PKs + `idx_products_name_trgm`) | 148 | **148** |
| Foreign keys | 76 | **76** |
| Check constraints (incl. Postgres `NOT NULL` checks) | — | **350** |
| Non-internal triggers | 2 | **2** (`trg_store_reviews_recalc`, `trg_stores_protect_admin_fields`) |

### `app_private` Schema & Function Permissions

| Function | `SECURITY DEFINER` | `search_path` | `PUBLIC` | `anon` | `authenticated` |
|---|---|---|---|---|---|
| `current_app_user_id()` | `true` | `""` | `false` | `false` | `true` |
| `current_customer_id()` | `true` | `""` | `false` | `false` | `true` |
| `has_app_role(RoleType)` | `true` | `""` | `false` | `false` | `true` |
| `owns_store(UUID)` | `true` | `""` | `false` | `false` | `true` |
| `protect_store_admin_fields()` | `false` (`INVOKER`) | `""` | `false` | `false` | `false` |
| `recalculate_store_rating()` | `true` | `""` | `false` | `false` | `false` |

- `anon` `USAGE` on `app_private`: **`false`**
- `authenticated` `USAGE` on `app_private`: **`true`**
- `pg_trgm` installed schema: **`extensions`**

---

## 4. Security Issues Discovered & Fixed During Live Validation

1. **Retailer self-approval vulnerability (fixed prior to project creation):**
   - Added `BEFORE UPDATE` trigger `trg_stores_protect_admin_fields` calling `app_private.protect_store_admin_fields()` (`SECURITY INVOKER`, `SET search_path = ''`).
   - Blocks non-admin `authenticated` / `anon` updates to `approval_status`, `rejection_reason`, `additional_info_note`, `rating_avg`, `review_count`, `is_mock_seed`, `retailer_id`, and `store_code` (`ERRCODE 42501`), while allowing normal retailer updates (e.g. `is_open`) and allowing `app_private.recalculate_store_rating()` (`SECURITY DEFINER`, running as `postgres`) to recalculate ratings cleanly.
2. **Column-level `purchase_cost_paise` leak to `anon` (caught during live testing and fixed):**
   - Live privilege check revealed `has_column_privilege('anon', 'public.store_products', 'purchase_cost_paise', 'SELECT')` was **`true`** despite `REVOKE SELECT (purchase_cost_paise)` because Supabase grants table-level `SELECT` (and DML) on `public` tables to `anon` by default.
   - Fixed by revoking all table-level privileges on `public.store_products` from `anon` and granting `SELECT` explicitly on the 16 non-cost columns only. Re-verified live: `anon_can_read_purchase_cost = false`, `anon_can_insert/update/delete = false`, `anon_can_read_selling_price = true`.
3. **`pg_trgm` in `public` schema (caught by Security Advisor and fixed):**
   - Moved `pg_trgm` to `extensions` schema (`ALTER EXTENSION pg_trgm SET SCHEMA extensions;`) and updated [prisma/supabase_rls.sql](file:///Users/zeeshan/shop/prisma/supabase_rls.sql).

---

## 5. Live Security, RLS, Trigger & Constraint Test Results

Executed directly against `apna-bazaar-development` using real `SET LOCAL ROLE anon`, `SET LOCAL ROLE authenticated`, and `request.jwt.claims` (`sub`) for separate synthetic identities (Customer A, Customer B, Retailer A, Retailer B, Admin). All synthetic test rows were deleted afterward (`users=0, stores=0, products=0, categories=0, orders=0, store_reviews=0` verified).

| # | Test Case | Result | Actual Observed Output |
|---|---|---|---|
| 1 | Anonymous reads only public data | **PASS** | Approved store visible, pending store hidden, `0` addresses, `0` orders |
| 2 | Customer A isolated from Customer B | **PASS** | Cross-customer rows seen=`0`, updated=`0` (`customer_addresses`, `orders`, `notifications`, `ai_conversations`) |
| 3 | Retailer A isolated from Retailer B | **PASS** | Retailer B rows seen=`0`, inventory updated=`0` (`stores`, `store_inventory`, `orders`, `store_products`) |
| 4 | Retailer cannot self-approve or tamper with protected store fields | **PASS** | All 6 protected fields (`approval_status`, `rejection_reason`, `additional_info_note`, `rating_avg`, `review_count`, `is_mock_seed`) blocked (`42501`); normal `is_open` update succeeded (`rows=1`) |
| 5 | Customer cannot escalate role or update store | **PASS** | `user_roles` insert blocked (`42501`); store rows updated=`0` |
| 6 | Admin-only ops blocked for non-admin | **PASS** | `store_approval_logs` insert blocked (`42501`) |
| 6b | Admin can approve store & write approval log | **PASS** | Admin updated `store_b` `approval_status = 'APPROVED'` (`rows=1`) and inserted log row |
| 7 | `purchase_cost_paise` blocked for `anon` | **PASS** | Blocked (`SQLSTATE=42501`) |
| 8 | DB `CHECK` constraints enforce integrity | **PASS** | Rejected negative `stock_qty`, negative `selling_price_paise`, `rating=6`, `cart_items.quantity=0`, `order_items.quantity=0` |
| 9 | Store rating recalculation trigger works | **PASS** | Inserting ratings `5` and `3` updated `stores.rating_avg` to `4` (trigger runs cleanly alongside `trg_stores_protect_admin_fields`) |
| 10a | `anon` blocked from `app_private` helpers | **PASS** | `app_private.current_app_user_id()` blocked (`42501`) |
| 10b | `authenticated` blocked from trigger functions | **PASS** | `app_private.recalculate_store_rating()` blocked (`42501`) |

---

## 6. Supabase Advisor Results & Triage

- **Security Advisor (`security`):** **0 errors, 0 warnings** (`{"lints": []}`) after moving `pg_trgm` to `extensions`.
- **Performance Advisor (`performance`):** Triaged without blindly adding or removing indexes:
  1. **`unused_index` (`INFO`, 64 findings) — Expected / No action now:** The database is brand-new and empty (`0` rows), so PostgreSQL has recorded zero index scans. Re-evaluate after real Phase 2/3 traffic and `pg_stat_user_indexes` history exist.
  2. **`unindexed_foreign_keys` (`INFO`, 22 findings) — Mostly defer; track targeted candidates:** Low-cardinality/admin/audit FK lookups (e.g. `*_actor_user_id_fkey`, `store_approval_logs_admin_user_id_fkey`, `support_messages_sender_id_fkey`) do not justify speculative write overhead yet. Revisit composite/single-column indexes when real query plans justify them (likely candidates once traffic grows: `cart_items(product_id)`, `cart_items(store_product_id)`, `payments(order_group_id)`, `refunds(payment_id)`, `store_inventory(product_id)`).
  3. **`multiple_permissive_policies` (`WARN`, 6 findings) — Expected / Optional cleanup later:**
     - Affected tables: `store_business_hours`, `store_payment_methods`, `store_photos`, `store_products`, `store_service_areas`, and `user_roles`.
     - Cause: Each table has a `SELECT` policy for `authenticated` plus a `FOR ALL` management policy for owners/admins (`FOR ALL` also covers `SELECT`, so Postgres evaluates both permissive policies with `OR` on `SELECT`).
     - Security impact: **None** (intentional union: approved/own readable + owner/admin manageable).
     - Performance cleanup (optional in a later pass): Split the `FOR ALL` policies into separate `FOR INSERT`, `FOR UPDATE`, and `FOR DELETE` policies so only one `SELECT` policy exists per table for `authenticated`.

---

## 7. Migration Bookkeeping & Future Workflow

Because the initial development database was bootstrapped via Supabase MCP before a local DB password was configured, two migration registries exist:

1. **Supabase registry (`supabase_migrations.schema_migrations`):** Contains `20261230062317` (`init_schema`), `20261230062344` (`rls_constraints_triggers`), and `20261230062432` (`harden_anon_column_and_pg_trgm`).
2. **Prisma registry (`public._prisma_migrations`):** Tracks version-controlled files under `prisma/migrations/` (currently `000001_init`).

### Reconciliation & Ongoing Rules
- Once `DATABASE_URL` and `DIRECT_URL` are configured in `.env.local`, inspect Prisma status first (`npx prisma migrate status`).
- Mark `000001_init` as already applied (`npx prisma migrate resolve --applied 000001_init`) so Prisma does **not** re-run `CREATE TABLE` DDL or reset the database.
- **For future schema & RLS changes:**
  1. Edit [prisma/schema.prisma](file:///Users/zeeshan/shop/prisma/schema.prisma) and generate a new migration folder with `npx prisma migrate dev --name <change>` (or `--create-only` when pairing SQL with RLS/triggers/grants).
  2. Keep [prisma/supabase_rls.sql](file:///Users/zeeshan/shop/prisma/supabase_rls.sql) as the canonical readable snapshot of RLS policies, constraints, triggers, and grants, **and** add incremental RLS/grant changes as versioned migrations under `prisma/migrations/` so both local and production databases stay in sync through `npx prisma migrate deploy`.
  3. Never use `prisma db push --force-reset`, `prisma migrate reset`, or drop/recreate against shared/staging/production databases.

---

## 8. Seed Validation Results (LIVE — PASSED)

Executed `npx tsx prisma/seed.ts` **twice** against `apna-bazaar-development` (`NODE_ENV` unset / development mode — production guard intact):

- **Run 1 exit code:** `0` (`Apna Bazaar seed completed successfully.`)
- **Run 2 exit code:** `0` (`Apna Bazaar seed completed successfully.`)
- **Idempotency (`COUNTS_AFTER_RUN_1 == COUNTS_AFTER_RUN_2`):** **`True`** (zero duplicates created)
- **Total duration (both runs combined):** `2m54s`

| Table / Check | After Run 1 | After Run 2 |
|---|---|---|
| `users` | `6` | `6` |
| `users` with `auth_provider_id IS NOT NULL` | `0` | `0` |
| `user_profiles` | `6` | `6` |
| `user_roles` | `6` | `6` |
| `customer_profiles` | `1` | `1` |
| `customer_addresses` | `2` | `2` |
| `retailers` | `5` | `5` |
| `stores` (total) | `5` | `5` |
| `stores` (`is_mock_seed = true`) | **`5`** | **`5`** |
| `stores` (`APPROVED` / `PENDING_VERIFICATION`) | `4` / `1` | `4` / `1` |
| `store_payment_methods` | `10` | `10` |
| `categories` | `7` | `7` |
| `brands` | `10` | `10` |
| `products` | `14` | `14` |
| `store_products` | `50` | `50` |
| `store_inventory` | `50` | `50` |
| `orders` | `6` | `6` |
| `order_items` | `17` | `17` |
| `shopping_lists` / `shopping_list_items` | `2` / `7` | `2` / `7` |
| `stock_movements` | `2` | `2` |
| `store_reviews` | `4` | `4` |
| `notifications` | `2` | `2` |

- **Prisma migration reconciliation:** `npx prisma migrate resolve --applied 000001_init` succeeded (`0`). `npx prisma migrate status` reports **`Database schema is up to date!`** (`public._prisma_migrations` shows `000001_init`, `finished = t`, `rolled_back = f`, `applied_steps_count = 0`).
- **Pooler hostname note:** This `ap-south-1` project uses `aws-1-ap-south-1.pooler.supabase.com` (updated in `.env.local`; [.env.example](file:///Users/zeeshan/shop/.env.example) still shows the template example).

### Also verified: seeded mock `anon` isolation
- `5/5` seeded stores are explicitly flagged `is_mock_seed = true` (`4` `APPROVED`, `1` `PENDING_VERIFICATION`).
- Zero fake passwords, OTPs, or `auth_provider_id` values were created.

---

## 9. Credential Rotation & Final Build Checks

- **Database password rotation:** Completed on `apna-bazaar-development` via Supabase Dashboard after an earlier malformed `DIRECT_URL` parse error echoed part of the old string. Both `DATABASE_URL` (`aws-1-ap-south-1.pooler.supabase.com:6543`) and `DIRECT_URL` (`aws-1-ap-south-1.pooler.supabase.com:5432`) were updated locally in [.env.local](file:///Users/zeeshan/shop/.env.local) and re-verified (`rc=0`, zero credentials printed).

| Check | Result |
|---|---|
| Pooled DB connection (`:6543`) | Passed (`rc=0`) |
| Direct DB connection (`:5432`) | Passed (`rc=0`) |
| `prisma validate` | Passed (`rc=0`) |
| `prisma migrate status` | Passed (`Database schema is up to date!`) |
| `npx tsc --noEmit` | Passed (0 errors) |
| `npm run lint` | Passed (0 errors, 0 warnings) |
| `npm run build` | Passed (`38/38` routes) |

---

## 10. Remaining Risks & Observations (Pre-Phase 2)

1. **Default Supabase table-level grants on other `public` tables:** `anon` has default Postgres `INSERT`/`UPDATE`/`DELETE` grants on other tables (blocked by RLS today because no `anon` write policies exist), and `public.stores` still allows `anon` column access to fields like `pan`, `fssai_number`, `business_reg_number`, `rejection_reason`, and `additional_info_note`. Before exposing direct PostgREST reads in production, either tighten column grants on `stores` or route all reads strictly through Next.js server DTOs.
2. **Verified-purchase review enforcement:** `store_reviews` / `product_reviews` `customer_insert_own_*` policies allow customers to insert reviews directly; Phase 2+ API routes should enforce qualifying completed orders and set `verified_purchase` strictly server-side (and consider protecting `verified_purchase` from client `INSERT` spoofing).
3. **Incremental RLS migrations:** Going forward, pair updates to [prisma/supabase_rls.sql](file:///Users/zeeshan/shop/prisma/supabase_rls.sql) with versioned migrations under `prisma/migrations/` so every environment deploys identically via `npx prisma migrate deploy`.
4. **Prisma 7 config notice (harmless):** Prisma 6 prints a deprecation notice for `package.json#prisma` (to move to `prisma.config.ts` on Prisma 7 upgrade).
5. **`.env.example` template hostname:** Update [.env.example](file:///Users/zeeshan/shop/.env.example) hint if desired to note newer `ap-south-1` projects may use `aws-1-ap-south-1.pooler.supabase.com`.
