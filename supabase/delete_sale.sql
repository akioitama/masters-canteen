-- Admin delete-order. Run once in the Supabase SQL Editor (existing projects).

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

GRANT EXECUTE ON FUNCTION public.delete_sale(bigint) TO authenticated;
