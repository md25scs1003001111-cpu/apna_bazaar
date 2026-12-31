-- =============================================================================
-- Apna Bazaar — Supabase PostgreSQL Constraints, Triggers & Row Level Security
-- =============================================================================
-- Run this SQL AFTER applying `prisma/migrations/000001_init/migration.sql`
-- (via `npx prisma migrate deploy` or Supabase SQL Editor).
-- Designed to satisfy Supabase Security Advisor checks:
--   - RLS enabled on ALL 46 public tables.
--   - Explicit TO anon / TO authenticated role scoping (no deprecated auth.role()).
--   - SECURITY DEFINER helpers isolated in non-exposed `app_private` schema,
--     with `SET search_path = ''`, `(SELECT auth.uid())`, and EXECUTE revoked
--     from PUBLIC and anon.
--   - Every INSERT/UPDATE/ALL policy includes explicit WITH CHECK clauses.
--   - Public policies never call `app_private.*` when evaluated by `anon`.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EXTENSIONS FOR SEARCH & CRYPTO
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- -----------------------------------------------------------------------------
-- 2. DATA INTEGRITY CHECK CONSTRAINTS
-- -----------------------------------------------------------------------------
ALTER TABLE public.store_inventory
  DROP CONSTRAINT IF EXISTS chk_store_inventory_non_negative,
  ADD CONSTRAINT chk_store_inventory_non_negative CHECK (stock_qty >= 0);

ALTER TABLE public.store_products
  DROP CONSTRAINT IF EXISTS chk_store_products_prices_non_negative,
  ADD CONSTRAINT chk_store_products_prices_non_negative
    CHECK (selling_price_paise >= 0 AND purchase_cost_paise >= 0 AND discount_paise >= 0);

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS chk_orders_totals_non_negative,
  ADD CONSTRAINT chk_orders_totals_non_negative
    CHECK (
      subtotal_mrp_paise >= 0
      AND discount_paise >= 0
      AND delivery_fee_paise >= 0
      AND tax_paise >= 0
      AND total_paise >= 0
    );

ALTER TABLE public.order_items
  DROP CONSTRAINT IF EXISTS chk_order_items_qty_positive,
  ADD CONSTRAINT chk_order_items_qty_positive
    CHECK (quantity > 0 AND unit_price_paise >= 0 AND mrp_paise >= 0 AND line_total_paise >= 0);

ALTER TABLE public.store_reviews
  DROP CONSTRAINT IF EXISTS chk_store_reviews_rating,
  ADD CONSTRAINT chk_store_reviews_rating CHECK (rating BETWEEN 1 AND 5);

ALTER TABLE public.product_reviews
  DROP CONSTRAINT IF EXISTS chk_product_reviews_rating,
  ADD CONSTRAINT chk_product_reviews_rating CHECK (rating BETWEEN 1 AND 5);

ALTER TABLE public.cart_items
  DROP CONSTRAINT IF EXISTS chk_cart_items_qty_positive,
  ADD CONSTRAINT chk_cart_items_qty_positive CHECK (quantity > 0);

ALTER TABLE public.shopping_list_items
  DROP CONSTRAINT IF EXISTS chk_shopping_list_items_qty_positive,
  ADD CONSTRAINT chk_shopping_list_items_qty_positive CHECK (quantity > 0);

-- Fast trigram product search index
CREATE INDEX IF NOT EXISTS idx_products_name_trgm
  ON public.products USING gin (name extensions.gin_trgm_ops);

-- Prevent anonymous callers from reading retailer wholesale cost columns via PostgREST.
-- Note: In PostgreSQL, revoking a single column does NOT override a table-level SELECT grant,
-- so we revoke all table-level privileges from `anon` and grant SELECT on safe columns only.
REVOKE ALL ON public.store_products FROM anon;
GRANT SELECT (
  id,
  store_id,
  product_id,
  variant_id,
  sku,
  selling_price_paise,
  mrp_paise,
  discount_paise,
  store_specific_image_url,
  store_specific_description,
  is_available,
  is_archived,
  is_fresh_arrival,
  fresh_arrival_published_at,
  created_at,
  updated_at
) ON public.store_products TO anon;

-- -----------------------------------------------------------------------------
-- 3. PRIVATE SCHEMA & SECURITY DEFINER HELPERS
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC;

CREATE OR REPLACE FUNCTION app_private.recalculate_store_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  target_store_id UUID;
BEGIN
  target_store_id := COALESCE(NEW.store_id, OLD.store_id);
  UPDATE public.stores
  SET
    rating_avg = sub.avg_rating,
    review_count = sub.cnt
  FROM (
    SELECT
      ROUND(AVG(rating)::numeric, 1)::float AS avg_rating,
      COUNT(*)::int AS cnt
    FROM public.store_reviews
    WHERE store_id = target_store_id
  ) sub
  WHERE public.stores.id = target_store_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_store_reviews_recalc ON public.store_reviews;
CREATE TRIGGER trg_store_reviews_recalc
AFTER INSERT OR UPDATE OR DELETE ON public.store_reviews
FOR EACH ROW EXECUTE FUNCTION app_private.recalculate_store_rating();

CREATE OR REPLACE FUNCTION app_private.current_app_user_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT id
  FROM public.users
  WHERE auth_provider_id = (SELECT auth.uid())::text
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app_private.has_app_role(required_role public."RoleType")
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = app_private.current_app_user_id()
      AND ur.role = required_role
  );
$$;

CREATE OR REPLACE FUNCTION app_private.owns_store(target_store_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.stores s
    JOIN public.retailers r ON r.id = s.retailer_id
    WHERE s.id = target_store_id
      AND r.user_id = app_private.current_app_user_id()
  );
$$;

CREATE OR REPLACE FUNCTION app_private.current_customer_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT cp.id
  FROM public.customer_profiles cp
  WHERE cp.user_id = app_private.current_app_user_id()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app_private.protect_store_admin_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user = 'anon'
     OR (current_user = 'authenticated' AND NOT app_private.has_app_role('admin'))
  THEN
    IF NEW.approval_status IS DISTINCT FROM OLD.approval_status
      OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
      OR NEW.additional_info_note IS DISTINCT FROM OLD.additional_info_note
      OR NEW.rating_avg IS DISTINCT FROM OLD.rating_avg
      OR NEW.review_count IS DISTINCT FROM OLD.review_count
      OR NEW.is_mock_seed IS DISTINCT FROM OLD.is_mock_seed
      OR NEW.retailer_id IS DISTINCT FROM OLD.retailer_id
      OR NEW.store_code IS DISTINCT FROM OLD.store_code
    THEN
      RAISE EXCEPTION 'Insufficient privilege to modify protected store fields (approval_status, rejection_reason, additional_info_note, rating_avg, review_count, is_mock_seed, retailer_id, store_code).'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stores_protect_admin_fields ON public.stores;
CREATE TRIGGER trg_stores_protect_admin_fields
BEFORE UPDATE ON public.stores
FOR EACH ROW EXECUTE FUNCTION app_private.protect_store_admin_fields();

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.current_app_user_id() TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.has_app_role(public."RoleType") TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.owns_store(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.current_customer_id() TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. ENABLE ROW LEVEL SECURITY ON ALL 46 APPLICATION TABLES
-- -----------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retailer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retailers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_approval_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recently_viewed_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_wastage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_tool_execution_logs ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 5. PUBLIC READ POLICIES (Catalog & Approved Stores Only — Safe for `anon`)
-- -----------------------------------------------------------------------------
CREATE POLICY "anon_auth_read_categories" ON public.categories
  FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY "anon_auth_read_brands" ON public.brands
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "anon_auth_read_products" ON public.products
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "anon_auth_read_product_images" ON public.product_images
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "anon_auth_read_product_variants" ON public.product_variants
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "anon_auth_read_store_reviews" ON public.store_reviews
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "anon_auth_read_product_reviews" ON public.product_reviews
  FOR SELECT TO anon, authenticated USING (true);

-- Split anon vs authenticated so `anon` never invokes `app_private.*`
CREATE POLICY "anon_read_approved_stores" ON public.stores
  FOR SELECT TO anon USING (approval_status = 'APPROVED');

CREATE POLICY "auth_read_stores" ON public.stores
  FOR SELECT TO authenticated USING (
    approval_status = 'APPROVED'
    OR app_private.owns_store(id)
    OR app_private.has_app_role('admin')
  );

CREATE POLICY "anon_read_approved_store_photos" ON public.store_photos
  FOR SELECT TO anon USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_id AND s.approval_status = 'APPROVED'
    )
  );

CREATE POLICY "auth_read_store_photos" ON public.store_photos
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_id AND s.approval_status = 'APPROVED'
    )
    OR app_private.owns_store(store_id)
    OR app_private.has_app_role('admin')
  );

CREATE POLICY "anon_read_approved_store_hours" ON public.store_business_hours
  FOR SELECT TO anon USING (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.approval_status = 'APPROVED')
  );

CREATE POLICY "auth_read_store_hours" ON public.store_business_hours
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.approval_status = 'APPROVED')
    OR app_private.owns_store(store_id)
    OR app_private.has_app_role('admin')
  );

CREATE POLICY "anon_read_approved_store_service_areas" ON public.store_service_areas
  FOR SELECT TO anon USING (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.approval_status = 'APPROVED')
  );

CREATE POLICY "auth_read_store_service_areas" ON public.store_service_areas
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.approval_status = 'APPROVED')
    OR app_private.owns_store(store_id)
    OR app_private.has_app_role('admin')
  );

CREATE POLICY "anon_read_approved_store_payment_methods" ON public.store_payment_methods
  FOR SELECT TO anon USING (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.approval_status = 'APPROVED')
  );

CREATE POLICY "auth_read_store_payment_methods" ON public.store_payment_methods
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.approval_status = 'APPROVED')
    OR app_private.owns_store(store_id)
    OR app_private.has_app_role('admin')
  );

CREATE POLICY "anon_read_active_store_products" ON public.store_products
  FOR SELECT TO anon USING (
    is_available = true
    AND is_archived = false
    AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.approval_status = 'APPROVED')
  );

CREATE POLICY "auth_read_store_products" ON public.store_products
  FOR SELECT TO authenticated USING (
    (
      is_available = true
      AND is_archived = false
      AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.approval_status = 'APPROVED')
    )
    OR app_private.owns_store(store_id)
    OR app_private.has_app_role('admin')
  );

-- Note: purchase_cost_paise MUST also be omitted from public/customer API DTOs
-- (authenticated customers should go through Next.js API routes, not direct PostgREST).

-- -----------------------------------------------------------------------------
-- 6. USER & CUSTOMER ISOLATION POLICIES (Explicit TO authenticated + WITH CHECK)
-- -----------------------------------------------------------------------------
CREATE POLICY "auth_read_own_user" ON public.users
  FOR SELECT TO authenticated
  USING (id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

CREATE POLICY "auth_manage_own_user_profile" ON public.user_profiles
  FOR ALL TO authenticated
  USING (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
  WITH CHECK (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

-- Users can READ their roles only; NEVER self-grant retailer or admin roles.
CREATE POLICY "auth_read_own_roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

CREATE POLICY "admin_manage_roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (app_private.has_app_role('admin'))
  WITH CHECK (app_private.has_app_role('admin'));

CREATE POLICY "customer_manage_own_profile" ON public.customer_profiles
  FOR ALL TO authenticated
  USING (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
  WITH CHECK (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

CREATE POLICY "customer_manage_own_addresses" ON public.customer_addresses
  FOR ALL TO authenticated
  USING (customer_id = app_private.current_customer_id() OR app_private.has_app_role('admin'))
  WITH CHECK (customer_id = app_private.current_customer_id() OR app_private.has_app_role('admin'));

CREATE POLICY "customer_manage_own_cart" ON public.carts
  FOR ALL TO authenticated
  USING (customer_id = app_private.current_customer_id())
  WITH CHECK (customer_id = app_private.current_customer_id());

CREATE POLICY "customer_manage_own_cart_items" ON public.cart_items
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.customer_id = app_private.current_customer_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.customer_id = app_private.current_customer_id()));

CREATE POLICY "customer_manage_own_shopping_lists" ON public.shopping_lists
  FOR ALL TO authenticated
  USING (customer_id = app_private.current_customer_id())
  WITH CHECK (customer_id = app_private.current_customer_id());

CREATE POLICY "customer_manage_own_shopping_list_items" ON public.shopping_list_items
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.shopping_lists sl WHERE sl.id = shopping_list_id AND sl.customer_id = app_private.current_customer_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.shopping_lists sl WHERE sl.id = shopping_list_id AND sl.customer_id = app_private.current_customer_id()));

CREATE POLICY "customer_manage_own_favourites" ON public.customer_favourites
  FOR ALL TO authenticated
  USING (customer_id = app_private.current_customer_id())
  WITH CHECK (customer_id = app_private.current_customer_id());

CREATE POLICY "customer_manage_own_price_alerts" ON public.price_alerts
  FOR ALL TO authenticated
  USING (customer_id = app_private.current_customer_id())
  WITH CHECK (customer_id = app_private.current_customer_id());

CREATE POLICY "customer_manage_own_recently_viewed" ON public.recently_viewed_products
  FOR ALL TO authenticated
  USING (customer_id = app_private.current_customer_id())
  WITH CHECK (customer_id = app_private.current_customer_id());

CREATE POLICY "customer_insert_own_store_review" ON public.store_reviews
  FOR INSERT TO authenticated
  WITH CHECK (customer_id = app_private.current_customer_id());

CREATE POLICY "customer_insert_own_product_review" ON public.product_reviews
  FOR INSERT TO authenticated
  WITH CHECK (customer_id = app_private.current_customer_id());

-- -----------------------------------------------------------------------------
-- 7. RETAILER & STORE ISOLATION POLICIES
-- -----------------------------------------------------------------------------
CREATE POLICY "retailer_manage_own_profile" ON public.retailer_profiles
  FOR ALL TO authenticated
  USING (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
  WITH CHECK (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_read_own_account" ON public.retailers
  FOR SELECT TO authenticated
  USING (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_update_own_stores" ON public.stores
  FOR UPDATE TO authenticated
  USING (app_private.owns_store(id) OR app_private.has_app_role('admin'))
  WITH CHECK (app_private.owns_store(id) OR app_private.has_app_role('admin'));
-- Note: Protected columns (approval_status, rejection_reason, additional_info_note,
-- rating_avg, review_count, is_mock_seed, retailer_id, store_code) are enforced at
-- the database level by `trg_stores_protect_admin_fields` (ERRCODE 42501).

CREATE POLICY "retailer_manage_own_store_products" ON public.store_products
  FOR ALL TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'))
  WITH CHECK (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_manage_own_store_inventory" ON public.store_inventory
  FOR ALL TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'))
  WITH CHECK (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_manage_own_store_photos" ON public.store_photos
  FOR ALL TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'))
  WITH CHECK (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_manage_own_store_hours" ON public.store_business_hours
  FOR ALL TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'))
  WITH CHECK (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_manage_own_service_areas" ON public.store_service_areas
  FOR ALL TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'))
  WITH CHECK (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_manage_own_payment_methods" ON public.store_payment_methods
  FOR ALL TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'))
  WITH CHECK (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

-- Ledger tables are append-only via trusted server transactions; owners read only
CREATE POLICY "retailer_read_own_stock_movements" ON public.stock_movements
  FOR SELECT TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_read_own_inventory_movements" ON public.inventory_movements
  FOR SELECT TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_read_own_adjustments" ON public.inventory_adjustments
  FOR SELECT TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_read_own_wastage" ON public.inventory_wastage
  FOR SELECT TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "retailer_read_own_approval_logs" ON public.store_approval_logs
  FOR SELECT TO authenticated
  USING (app_private.owns_store(store_id) OR app_private.has_app_role('admin'));

CREATE POLICY "admin_insert_approval_logs" ON public.store_approval_logs
  FOR INSERT TO authenticated
  WITH CHECK (app_private.has_app_role('admin'));

-- -----------------------------------------------------------------------------
-- 8. ORDERS, PAYMENTS, NOTIFICATIONS, SUPPORT & AI ISOLATION
-- -----------------------------------------------------------------------------
-- Order writes happen strictly inside atomic server transactions (service role).
CREATE POLICY "read_own_order_groups" ON public.order_groups
  FOR SELECT TO authenticated
  USING (customer_id = app_private.current_customer_id() OR app_private.has_app_role('admin'));

CREATE POLICY "read_own_orders" ON public.orders
  FOR SELECT TO authenticated
  USING (
    customer_id = app_private.current_customer_id()
    OR app_private.owns_store(store_id)
    OR app_private.has_app_role('admin')
  );

CREATE POLICY "read_own_order_items" ON public.order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = app_private.current_customer_id()
          OR app_private.owns_store(o.store_id)
          OR app_private.has_app_role('admin')
        )
    )
  );

CREATE POLICY "read_own_payments" ON public.payments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = app_private.current_customer_id()
          OR app_private.owns_store(o.store_id)
          OR app_private.has_app_role('admin')
        )
    )
  );

CREATE POLICY "admin_read_payment_events" ON public.payment_events
  FOR SELECT TO authenticated
  USING (app_private.has_app_role('admin'));

CREATE POLICY "read_own_refunds" ON public.refunds
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = app_private.current_customer_id()
          OR app_private.owns_store(o.store_id)
          OR app_private.has_app_role('admin')
        )
    )
  );

CREATE POLICY "users_manage_own_notifications" ON public.notifications
  FOR ALL TO authenticated
  USING (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
  WITH CHECK (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

CREATE POLICY "users_manage_own_notification_prefs" ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
  WITH CHECK (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

CREATE POLICY "users_manage_own_support_tickets" ON public.support_tickets
  FOR ALL TO authenticated
  USING (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
  WITH CHECK (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

CREATE POLICY "users_manage_own_support_messages" ON public.support_messages
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = ticket_id
        AND (t.user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = ticket_id
        AND (t.user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
    )
  );

CREATE POLICY "users_isolate_own_ai_conversations" ON public.ai_conversations
  FOR ALL TO authenticated
  USING (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
  WITH CHECK (user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'));

CREATE POLICY "users_isolate_own_ai_messages" ON public.ai_messages
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = conversation_id
        AND (c.user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = conversation_id
        AND (c.user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
    )
  );

CREATE POLICY "users_read_own_ai_tool_logs" ON public.ai_tool_execution_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = conversation_id
        AND (c.user_id = app_private.current_app_user_id() OR app_private.has_app_role('admin'))
    )
  );

-- -----------------------------------------------------------------------------
-- 10. PHASE 2B-1: CUSTOMER ID + PIN AUTH TABLES (ZERO POSTGREST ACCESS)
-- -----------------------------------------------------------------------------
-- Kept synchronized with prisma/migrations/20261231000001_add_customer_id_pin_auth.
-- All 4 tables enforce RLS with zero policies and explicit REVOKE ALL FROM
-- PUBLIC, anon, authenticated. `customer_code_seq` is revoked as well.

ALTER TABLE public.customer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_action_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_auth_attempts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_credentials FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.customer_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.customer_action_tokens FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.customer_auth_attempts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.customer_code_seq FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION app_private.prevent_customer_code_change() FROM PUBLIC, anon, authenticated;
