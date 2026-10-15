-- Replace the canteen menu.
-- Keeps old products in the database (deactivated) so past receipts stay valid.
-- Run once in the Supabase SQL Editor.

CREATE TEMP TABLE new_menu (
  name text PRIMARY KEY,
  category text NOT NULL
);

INSERT INTO new_menu (name, category) VALUES
  -- Soup
  ('Hot & Sour Soup', 'Soup'),
  -- Drinks
  ('Fresh Juice & Shake', 'Drinks'),
  -- Rice
  ('Shahi Biryani', 'Rice'),
  ('Afghani Pulao', 'Rice'),
  ('Egg Fried Rice', 'Rice'),
  ('Garlic Rice', 'Rice'),
  -- Pakistani
  ('Chicken Jalfrezi', 'Pakistani'),
  ('Chicken Ginger', 'Pakistani'),
  ('Chicken Boneless Handi', 'Pakistani'),
  ('Chicken Karahi', 'Pakistani'),
  ('Chicken Mughlai Qorma', 'Pakistani'),
  ('Chicken Makhani Handi', 'Pakistani'),
  ('Chicken Achari Karahi', 'Pakistani'),
  ('Matar Keema', 'Pakistani'),
  ('Chicken Haleem', 'Pakistani'),
  ('Milli Julli Tarkari', 'Pakistani'),
  ('Dal Mash', 'Pakistani'),
  ('Dal Chana', 'Pakistani'),
  ('Murgh Chana', 'Pakistani'),
  -- BBQ
  ('Chicken Tikka Piece', 'BBQ'),
  ('Murgh Kabab', 'BBQ'),
  ('Malai Boti', 'BBQ'),
  ('Thai Boti', 'BBQ'),
  -- Desserts
  ('Cream Caramel', 'Desserts'),
  ('Gulab Jamun', 'Desserts'),
  ('Shahi Tukda', 'Desserts'),
  ('Kheer', 'Desserts'),
  -- Chinese
  ('Chicken Manchurian', 'Chinese'),
  ('Black Pepper Chicken', 'Chinese'),
  ('Kung Pao Chicken', 'Chinese'),
  ('Chicken Cashew Nut', 'Chinese'),
  ('Mongolian Chicken', 'Chinese'),
  ('Chicken Chilli Dry', 'Chinese'),
  ('Beef Chilli Dry', 'Chinese'),
  ('Sweet & Sour Chicken', 'Chinese'),
  ('Fish in Garlic Mushroom', 'Chinese'),
  ('Chicken Chowmein', 'Chinese'),
  ('Three Lime Thai Fish', 'Chinese'),
  -- Pasta
  ('Penne Pasta Arrabbiata', 'Pasta'),
  ('Fettuccine Alfredo', 'Pasta'),
  ('Lasagne', 'Pasta'),
  -- Fast Food
  ('Chicken Cheese Bread Roll', 'Fast Food'),
  ('Chinese Spring Roll', 'Fast Food'),
  ('Classic Zinger Burger', 'Fast Food'),
  ('Chicken Burger', 'Fast Food'),
  ('Chicken Wraps', 'Fast Food'),
  ('Smoked Sandwich', 'Fast Food'),
  ('Pizza Small', 'Fast Food'),
  ('Pizza Medium / Regular', 'Fast Food');

INSERT INTO public.categories (name)
SELECT DISTINCT category
FROM new_menu
ON CONFLICT (name) DO NOTHING;

UPDATE public.products
SET is_active = false;

UPDATE public.products AS p
SET
  category_id = c.id,
  price = 500,
  is_active = true,
  stock = CASE WHEN p.stock > 0 THEN p.stock ELSE 50 END,
  low_stock_threshold = 5
FROM new_menu AS m
JOIN public.categories AS c ON c.name = m.category
WHERE p.name = m.name;

INSERT INTO public.products (name, category_id, price, stock, low_stock_threshold, is_active)
SELECT m.name, c.id, 500, 50, 5, true
FROM new_menu AS m
JOIN public.categories AS c ON c.name = m.category
WHERE NOT EXISTS (
  SELECT 1
  FROM public.products AS p
  WHERE p.name = m.name
);
