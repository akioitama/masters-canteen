-- Sample catalog for a new project. Run after schema.sql.
-- Does not create users.

INSERT INTO public.categories (name) VALUES
  ('Soup'),
  ('Drinks'),
  ('Rice'),
  ('Pakistani'),
  ('BBQ'),
  ('Chinese'),
  ('Pasta'),
  ('Fast Food'),
  ('Desserts')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.products (name, category_id, price, stock, low_stock_threshold, is_active)
SELECT v.name, c.id, 500, 50, 5, true
FROM (
  VALUES
    ('Hot & Sour Soup', 'Soup'),
    ('Fresh Juice & Shake', 'Drinks'),
    ('Shahi Biryani', 'Rice'),
    ('Afghani Pulao', 'Rice'),
    ('Egg Fried Rice', 'Rice'),
    ('Garlic Rice', 'Rice'),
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
    ('Chicken Tikka Piece', 'BBQ'),
    ('Murgh Kabab', 'BBQ'),
    ('Malai Boti', 'BBQ'),
    ('Thai Boti', 'BBQ'),
    ('Cream Caramel', 'Desserts'),
    ('Gulab Jamun', 'Desserts'),
    ('Shahi Tukda', 'Desserts'),
    ('Kheer', 'Desserts'),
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
    ('Penne Pasta Arrabbiata', 'Pasta'),
    ('Fettuccine Alfredo', 'Pasta'),
    ('Lasagne', 'Pasta'),
    ('Chicken Cheese Bread Roll', 'Fast Food'),
    ('Chinese Spring Roll', 'Fast Food'),
    ('Classic Zinger Burger', 'Fast Food'),
    ('Chicken Burger', 'Fast Food'),
    ('Chicken Wraps', 'Fast Food'),
    ('Smoked Sandwich', 'Fast Food'),
    ('Pizza Small', 'Fast Food'),
    ('Pizza Medium / Regular', 'Fast Food')
) AS v(name, category)
JOIN public.categories c ON c.name = v.category
WHERE NOT EXISTS (
  SELECT 1 FROM public.products p WHERE p.name = v.name
);
