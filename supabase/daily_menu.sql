-- Today's menu. Run once in the Supabase SQL Editor (existing projects).

CREATE TABLE IF NOT EXISTS public.daily_menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_date date NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (menu_date, product_id)
);

CREATE INDEX IF NOT EXISTS idx_daily_menu_date ON public.daily_menu_items (menu_date);

GRANT SELECT, INSERT, DELETE ON public.daily_menu_items TO authenticated;

ALTER TABLE public.daily_menu_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS daily_menu_select ON public.daily_menu_items;
CREATE POLICY daily_menu_select ON public.daily_menu_items
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS daily_menu_admin_insert ON public.daily_menu_items;
CREATE POLICY daily_menu_admin_insert ON public.daily_menu_items
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS daily_menu_admin_delete ON public.daily_menu_items;
CREATE POLICY daily_menu_admin_delete ON public.daily_menu_items
  FOR DELETE TO authenticated
  USING (public.is_admin());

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

GRANT EXECUTE ON FUNCTION public.set_daily_menu(date, uuid[]) TO authenticated;
