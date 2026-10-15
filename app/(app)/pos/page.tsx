import { PosScreen } from "@/components/pos/pos-screen";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { todayDateInput } from "@/lib/utils/format";

export default async function PosPage() {
  await requireUser();
  const supabase = await createClient();

  const [{ data: categories }, { data: products, error }, { data: menuRows }] = await Promise.all([
    supabase.from("categories").select("id, name, created_at").order("name"),
    supabase
      .from("products")
      .select("id, name, category_id, price, stock, low_stock_threshold, is_active, created_at, updated_at")
      .order("name"),
    supabase.from("daily_menu_items").select("product_id").eq("menu_date", todayDateInput()),
  ]);

  if (error) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <p className="text-red-700">Products could not be loaded. Please try again.</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-0 flex-1 overflow-hidden">
      <PosScreen
        categories={categories ?? []}
        initialProducts={products ?? []}
        todaysMenuIds={(menuRows ?? []).map((row) => row.product_id)}
      />
    </main>
  );
}
