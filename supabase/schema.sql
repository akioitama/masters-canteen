-- Campus Canteen POS
-- Run this in the Supabase SQL Editor (once per project).

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'cashier')),
  counter_id integer CHECK (counter_id IN (1, 2, 3)),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cashier_requires_counter CHECK (
    role <> 'cashier' OR counter_id IS NOT NULL
  )
);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
END;
$$;

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(trim(name)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  category_id uuid NOT NULL REFERENCES public.categories (id) ON DELETE RESTRICT,
  price numeric(10, 2) NOT NULL CHECK (price > 0),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.sales (
  id bigserial PRIMARY KEY,
  cashier_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  counter_id integer NOT NULL CHECK (counter_id IN (1, 2, 3)),
  subtotal numeric(12, 2) NOT NULL CHECK (subtotal >= 0),
  discount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total numeric(12, 2) NOT NULL CHECK (total >= 0),
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'card')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discount_not_above_subtotal CHECK (discount <= subtotal),
  CONSTRAINT total_matches CHECK (total = subtotal - discount)
);

ALTER SEQUENCE public.sales_id_seq RESTART WITH 1001;

CREATE TABLE public.sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id bigint NOT NULL REFERENCES public.sales (id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products (id) ON DELETE RESTRICT,
  product_name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(10, 2) NOT NULL CHECK (unit_price >= 0),
  total_price numeric(12, 2) NOT NULL CHECK (total_price >= 0),
  CONSTRAINT line_total_matches CHECK (total_price = unit_price * quantity)
);

CREATE TABLE public.inventory_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity <> 0),
  transaction_type text NOT NULL CHECK (
    transaction_type IN ('sale', 'stock_addition', 'stock_adjustment')
  ),
  reference_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_category_id ON public.products (category_id);
CREATE INDEX idx_products_active ON public.products (is_active);
CREATE INDEX idx_sales_created_at ON public.sales (created_at DESC);
CREATE INDEX idx_sales_counter_id ON public.sales (counter_id);
CREATE INDEX idx_sales_cashier_id ON public.sales (cashier_id);
CREATE INDEX idx_sale_items_sale_id ON public.sale_items (sale_id);
CREATE INDEX idx_inventory_product_id ON public.inventory_transactions (product_id);

CREATE TABLE public.daily_menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_date date NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (menu_date, product_id)
);

CREATE INDEX idx_daily_menu_date ON public.daily_menu_items (menu_date);

CREATE TRIGGER products_set_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE PROCEDURE public.set_updated_at();

CREATE OR REPLACE FUNCTION public.record_initial_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.stock > 0 THEN
    INSERT INTO public.inventory_transactions (
      product_id, quantity, transaction_type, reference_id
    )
    VALUES (NEW.id, NEW.stock, 'stock_addition', 'initial');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER products_initial_stock
  AFTER INSERT ON public.products
  FOR EACH ROW
  EXECUTE PROCEDURE public.record_initial_stock();

-- ---------------------------------------------------------------------------
-- New auth user → profile
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_counter integer;
  v_name text;
BEGIN
  v_role := NEW.raw_user_meta_data->>'role';
  IF v_role IS NULL OR v_role NOT IN ('admin', 'cashier') THEN
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'admin') THEN
      v_role := 'admin';
    ELSE
      v_role := 'cashier';
    END IF;
  END IF;

  v_counter := nullif(NEW.raw_user_meta_data->>'counter_id', '')::integer;
  v_name := nullif(trim(NEW.raw_user_meta_data->>'name'), '');
  IF v_name IS NULL THEN
    v_name := split_part(NEW.email, '@', 1);
  END IF;

  INSERT INTO public.profiles (id, name, email, role, counter_id)
  VALUES (NEW.id, v_name, NEW.email, v_role, v_counter);

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE PROCEDURE public.handle_new_user();

-- Prevent cashiers from changing their own role or counter via the API.
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.counter_id := OLD.counter_id;
    NEW.email := OLD.email;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_protect_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE PROCEDURE public.protect_profile_fields();

-- ---------------------------------------------------------------------------
-- Atomic sale: lock stock → insert sale + items → reduce stock
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.complete_sale(
  p_items jsonb,
  p_discount numeric,
  p_payment_method text,
  p_counter_id integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_profile public.profiles%ROWTYPE;
  v_counter integer;
  v_sale_id bigint;
  v_subtotal numeric(12, 2) := 0;
  v_discount numeric(12, 2);
  v_total numeric(12, 2);
  v_row record;
  v_product public.products%ROWTYPE;
  v_line_total numeric(12, 2);
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'profile_not_found';
  END IF;

  IF v_profile.role NOT IN ('admin', 'cashier') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  v_counter := coalesce(v_profile.counter_id, p_counter_id);
  IF v_counter IS NULL OR v_counter NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'counter_not_assigned';
  END IF;

  -- Cashiers must always sell from their assigned counter.
  IF v_profile.role = 'cashier' AND v_counter <> v_profile.counter_id THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF p_payment_method NOT IN ('cash', 'card') THEN
    RAISE EXCEPTION 'invalid_payment_method';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'empty_cart';
  END IF;

  v_discount := coalesce(p_discount, 0);
  IF v_discount < 0 THEN
    RAISE EXCEPTION 'invalid_discount';
  END IF;

  FOR v_row IN
    SELECT
      (e.value->>'product_id')::uuid AS product_id,
      SUM((e.value->>'quantity')::integer) AS quantity
    FROM jsonb_array_elements(p_items) AS e
    GROUP BY 1
    ORDER BY 1
  LOOP
    IF v_row.product_id IS NULL THEN
      RAISE EXCEPTION 'product_not_found';
    END IF;

    IF v_row.quantity IS NULL OR v_row.quantity <= 0 THEN
      RAISE EXCEPTION 'invalid_quantity';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_row.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'product_not_found';
    END IF;

    IF NOT v_product.is_active THEN
      RAISE EXCEPTION 'product_inactive';
    END IF;

    IF v_product.stock < v_row.quantity THEN
      RAISE EXCEPTION 'insufficient_stock';
    END IF;

    v_subtotal := v_subtotal + (v_product.price * v_row.quantity);
  END LOOP;

  IF v_discount > v_subtotal THEN
    RAISE EXCEPTION 'invalid_discount';
  END IF;

  v_total := v_subtotal - v_discount;

  INSERT INTO public.sales (
    cashier_id, counter_id, subtotal, discount, total, payment_method
  )
  VALUES (
    v_profile.id, v_counter, v_subtotal, v_discount, v_total, p_payment_method
  )
  RETURNING id INTO v_sale_id;

  FOR v_row IN
    SELECT
      (e.value->>'product_id')::uuid AS product_id,
      SUM((e.value->>'quantity')::integer) AS quantity
    FROM jsonb_array_elements(p_items) AS e
    GROUP BY 1
    ORDER BY 1
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_row.product_id
    FOR UPDATE;

    v_line_total := v_product.price * v_row.quantity;

    INSERT INTO public.sale_items (
      sale_id, product_id, product_name, quantity, unit_price, total_price
    )
    VALUES (
      v_sale_id,
      v_product.id,
      v_product.name,
      v_row.quantity,
      v_product.price,
      v_line_total
    );

    UPDATE public.products
    SET stock = stock - v_row.quantity
    WHERE id = v_product.id;

    INSERT INTO public.inventory_transactions (
      product_id, quantity, transaction_type, reference_id
    )
    VALUES (
      v_product.id, -v_row.quantity, 'sale', v_sale_id::text
    );
  END LOOP;

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total', v_total
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Admin stock addition
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.add_stock(
  p_product_id uuid,
  p_quantity integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stock integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'invalid_quantity';
  END IF;

  UPDATE public.products
  SET stock = stock + p_quantity
  WHERE id = p_product_id
  RETURNING stock INTO v_stock;

  IF v_stock IS NULL THEN
    RAISE EXCEPTION 'product_not_found';
  END IF;

  INSERT INTO public.inventory_transactions (
    product_id, quantity, transaction_type, reference_id
  )
  VALUES (
    p_product_id, p_quantity, 'stock_addition', auth.uid()::text
  );

  RETURN v_stock;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_daily_menu(p_date date, p_product_ids uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF p_date IS NULL THEN
    RAISE EXCEPTION 'invalid_date';
  END IF;

  DELETE FROM public.daily_menu_items
  WHERE menu_date = p_date;

  IF p_product_ids IS NOT NULL AND array_length(p_product_ids, 1) IS NOT NULL THEN
    INSERT INTO public.daily_menu_items (menu_date, product_id)
    SELECT p_date, p.id
    FROM public.products AS p
    WHERE p.is_active
      AND p.id = ANY (p_product_ids)
    ON CONFLICT (menu_date, product_id) DO NOTHING;
  END IF;

  SELECT COUNT(*)::integer INTO v_count
  FROM public.daily_menu_items
  WHERE menu_date = p_date;

  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- Admin delete sale: restore stock, then remove the order
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.delete_sale(p_sale_id bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item record;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF p_sale_id IS NULL THEN
    RAISE EXCEPTION 'sale_not_found';
  END IF;

  PERFORM 1 FROM public.sales WHERE id = p_sale_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'sale_not_found';
  END IF;

  FOR v_item IN
    SELECT product_id, SUM(quantity)::integer AS quantity
    FROM public.sale_items
    WHERE sale_id = p_sale_id
      AND product_id IS NOT NULL
    GROUP BY product_id
    ORDER BY product_id
  LOOP
    PERFORM 1 FROM public.products WHERE id = v_item.product_id FOR UPDATE;
    UPDATE public.products
    SET stock = stock + v_item.quantity
    WHERE id = v_item.product_id;
  END LOOP;

  DELETE FROM public.inventory_transactions
  WHERE transaction_type = 'sale'
    AND reference_id = p_sale_id::text;

  DELETE FROM public.sales WHERE id = p_sale_id;

  RETURN true;
END;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT SELECT ON public.sales TO authenticated;
GRANT SELECT ON public.sale_items TO authenticated;
GRANT SELECT ON public.inventory_transactions TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.daily_menu_items TO authenticated;

GRANT USAGE, SELECT ON SEQUENCE public.sales_id_seq TO authenticated;

GRANT EXECUTE ON FUNCTION public.complete_sale(jsonb, numeric, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_stock(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_daily_menu(date, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_sale(bigint) TO authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_menu_items ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_admin_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- categories
CREATE POLICY categories_select ON public.categories
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY categories_admin_insert ON public.categories
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY categories_admin_update ON public.categories
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY categories_admin_delete ON public.categories
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- products
CREATE POLICY products_select ON public.products
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY products_admin_insert ON public.products
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY products_admin_update ON public.products
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY products_admin_delete ON public.products
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- sales
CREATE POLICY sales_select ON public.sales
  FOR SELECT TO authenticated
  USING (cashier_id = auth.uid() OR public.is_admin());

-- sale_items
CREATE POLICY sale_items_select ON public.sale_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.sales s
      WHERE s.id = sale_items.sale_id
        AND (s.cashier_id = auth.uid() OR public.is_admin())
    )
  );

-- inventory_transactions
CREATE POLICY inventory_admin_select ON public.inventory_transactions
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY inventory_admin_delete ON public.inventory_transactions
  FOR DELETE TO authenticated
  USING (public.is_admin());

CREATE POLICY daily_menu_select ON public.daily_menu_items
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY daily_menu_admin_insert ON public.daily_menu_items
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY daily_menu_admin_delete ON public.daily_menu_items
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- Realtime: stock changes appear on other counters immediately
-- ---------------------------------------------------------------------------

ALTER TABLE public.products REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'products'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  END IF;
END;
$$;
