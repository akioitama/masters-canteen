export type UserRole = "admin" | "cashier";
export type PaymentMethod = "cash" | "card";
export type TransactionType = "sale" | "stock_addition" | "stock_adjustment";
export type CounterId = 1 | 2 | 3;

export type Profile = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  counter_id: CounterId | null;
  created_at: string;
};

export type Category = {
  id: string;
  name: string;
  created_at: string;
};

export type Product = {
  id: string;
  name: string;
  category_id: string;
  price: number;
  stock: number;
  low_stock_threshold: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductWithCategory = Product & {
  categories: { id: string; name: string } | { id: string; name: string }[] | null;
};

export type DailyMenuItem = {
  id: string;
  menu_date: string;
  product_id: string;
  created_at: string;
};

export type Sale = {
  id: number;
  cashier_id: string;
  counter_id: CounterId;
  subtotal: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  created_at: string;
};

export type SaleItem = {
  id: string;
  sale_id: number;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
};

export type SaleWithCashier = Sale & {
  profiles: { name: string; email: string } | { name: string; email: string }[] | null;
};

export type SaleDetail = SaleWithCashier & {
  sale_items: SaleItem[];
};

export type InventoryTransaction = {
  id: string;
  product_id: string;
  quantity: number;
  transaction_type: TransactionType;
  reference_id: string | null;
  created_at: string;
};

export type CartItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  stock: number;
};

export type SessionUser = {
  id: string;
  email: string;
  profile: Profile;
};
