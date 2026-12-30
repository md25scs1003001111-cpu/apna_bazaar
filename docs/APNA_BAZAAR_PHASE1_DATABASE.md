# Apna Bazaar — Phase 1: Database Setup & Connection Guide

> **ORM Chosen:** **Prisma 6** (`prisma@6`, `@prisma/client@6`)  
> **Database Provider:** **Supabase PostgreSQL** (`ap-south-1` Mumbai recommended)  
> **Status:** Complete local schema, RLS SQL, seed script, and server-only DB helpers created and validated. **No live Supabase project is connected yet.**

---

## 1. Files Created in Phase 1

- [`.env.example`](../.env.example) — Documents required env vars (`DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, server-only `SUPABASE_SERVICE_ROLE_KEY`).
- [`prisma/schema.prisma`](../prisma/schema.prisma) — Complete normalized PostgreSQL schema (**46 models** across Identity, Retailers/Stores, Catalogue, Shopping, Orders/Payments, Inventory/Movements, Reviews/Notifications/Support, and AI Conversations) using **integer paise** for all monetary amounts.
- [`prisma/supabase_rls.sql`](../prisma/supabase_rls.sql) — `CHECK` constraints (non-negative stock & paise, rating `1..5`), `pg_trgm` product search index, automatic store rating trigger, and **Row Level Security (RLS)** policies for Customer, Retailer, Admin, and Public isolation.
- [`prisma/seed.ts`](../prisma/seed.ts) — Idempotent seed script importing from untouched `src/data/mockData.ts`.
- [`src/lib/db.ts`](../src/lib/db.ts) — Serverless-safe Prisma singleton.
- [`src/lib/money.ts`](../src/lib/money.ts) — `toPaise`, `fromPaise`, and `formatPaiseINR` conversion helpers.
- [`src/lib/env.server.ts`](../src/lib/env.server.ts) — Server-only environment validation helpers.

---

## 2. How to Connect Your Supabase Project (Credentials Needed)

1. Create a Supabase project at https://supabase.com/dashboard (choose **South Asia / Mumbai (`ap-south-1`)**).
2. Copy `.env.example` to `.env.local` (ignored by `.gitignore` — never commit it!).
3. Fill in:
   - `DATABASE_URL` — from *Project Settings → Database → Connection string → Transaction pooler (port 6543)*, append `?pgbouncer=true&connection_limit=1`.
   - `DIRECT_URL` — from *Project Settings → Database → Session pooler / Direct (port 5432)*.
   - `NEXT_PUBLIC_SUPABASE_URL` — from *Project Settings → API → Project URL*.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from *Project Settings → API → anon public key*.
   - `SUPABASE_SERVICE_ROLE_KEY` — from *Project Settings → API → service_role key* (**SERVER-ONLY — never prefix with `NEXT_PUBLIC_`**).
4. Push schema & apply RLS/constraints:
   ```bash
   npx prisma db push
   # Then paste prisma/supabase_rls.sql into Supabase SQL Editor and Run
   ```
5. Seed sample marketplace data:
   ```bash
   npx tsx prisma/seed.ts
   ```
6. **Before Phase 2:** Do NOT import `src/lib/db.ts` into any `"use client"` component. All database calls stay strictly inside `src/app/api/**` or Server Actions.

---

## 3. Why Prisma 6 Was Chosen
- Strong TypeScript type safety matching `src/types/index.ts`.
- First-class dual-URL (`DATABASE_URL` pooled + `DIRECT_URL` direct) serverless support for Vercel + Supabase Supavisor.
- Stable `schema.prisma` format with predictable migrations and zero breaking Prisma 7 config churn.

---

## 4. Schema Isolation Highlights
- **Canonical vs Retailer Listings:** `products` (master SKU) is strictly separated from `store_products` (store price, MRP override, discount, private `purchase_cost_paise`, SKU, availability, fresh-arrival flag) and `store_inventory`. One retailer can never overwrite another retailer's listing.
- **Historical Order Integrity:** `order_items` snapshots `name_snapshot`, `pack_size_snapshot`, `unit_price_paise`, `mrp_paise`, and `line_total_paise` at purchase time; `orders` stores `delivery_address_snapshot` JSONB.
- **Split Baskets:** `order_groups` links multiple store orders placed in one split checkout (`split_group_code`).
- **Auditable Inventory:** `stock_movements`, `inventory_movements`, `inventory_adjustments`, and `inventory_wastage` record previous qty, delta, new qty, reason, order ref, and actor user.
- **No Plaintext Credentials:** Zero password or raw OTP columns exist in application tables — authentication belongs to Supabase Auth in Phase 2.
