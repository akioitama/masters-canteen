import { TodayMenuPicker } from "@/components/menu/today-menu-picker";
import { TodayMenuView } from "@/components/menu/today-menu-view";
import { PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { todayDateInput } from "@/lib/utils/format";
import type { ProductWithCategory } from "@/types/database";

export default async function MenuPage() {
  const session = await requireUser();
  const supabase = await createClient();
  const today = todayDateInput();

  const [{ data: products, error }, menuResult] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, category_id, price, stock, low_stock_threshold, is_active, created_at, updated_at, categories(id, name)"
      )
      .eq("is_active", true)
      .order("name"),
    supabase.from("daily_menu_items").select("product_id").eq("menu_date", today),
  ]);

  if (error) {
    return (
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <p className="text-red-700">Menu could not be loaded.</p>
      </main>
    );
  }

  if (menuResult.error) {
    return (
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-3xl rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
          <h1 className="text-xl font-bold">Today&apos;s menu is not set up yet</h1>
          <p className="mt-2 text-sm">
            Open the Supabase SQL Editor, paste and run the file <code>supabase/daily_menu.sql</code>, then refresh
            this page.
          </p>
        </div>
      </main>
    );
  }

  const catalog = (products ?? []) as ProductWithCategory[];
  const selectedIds = (menuResult.data ?? []).map((row) => row.product_id);
  const selectedSet = new Set(selectedIds);
  const todaysItems = catalog.filter((product) => selectedSet.has(product.id));

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto max-w-6xl">
        <PageTitle title="Today's Menu" />
        {session.profile.role === "admin" ? (
          <TodayMenuPicker
            key={`${today}-${selectedIds.slice().sort().join(",")}`}
            products={catalog}
            selectedIds={selectedIds}
            menuDate={today}
          />
        ) : (
          <TodayMenuView products={todaysItems} menuDate={today} />
        )}
      </div>
    </main>
  );
}
