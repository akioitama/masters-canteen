import { RecentSales } from "@/components/sales/recent-sales";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatMoney, todayStartIso } from "@/lib/utils/format";
import type { SaleWithCashier } from "@/types/database";

export default async function DashboardPage() {
  await requireAdmin();
  const supabase = await createClient();
  const start = todayStartIso();

  const { data: todaySales, error: salesError } = await supabase
    .from("sales")
    .select("id, counter_id, cashier_id, total, payment_method, created_at, profiles(name, email)")
    .gte("created_at", start)
    .order("created_at", { ascending: false });

  if (salesError) {
    return (
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <p className="text-red-700">Dashboard data could not be loaded.</p>
      </main>
    );
  }

  const sales = (todaySales ?? []) as SaleWithCashier[];
  const todayTotal = sales.reduce((sum, sale) => sum + Number(sale.total), 0);
  const todayOrders = sales.length;

  const saleIds = sales.map((sale) => sale.id);
  let itemsSold = 0;
  if (saleIds.length) {
    const { data: items } = await supabase.from("sale_items").select("quantity, sale_id").in("sale_id", saleIds);
    itemsSold = (items ?? []).reduce((sum, item) => sum + Number(item.quantity), 0);
  }

  const { data: products } = await supabase
    .from("products")
    .select("id, stock, low_stock_threshold, is_active")
    .eq("is_active", true);
  const lowStock = (products ?? []).filter((product) => product.stock <= product.low_stock_threshold).length;

  const stats = [
    { label: "Today's Sales", value: formatMoney(todayTotal) },
    { label: "Today's Orders", value: String(todayOrders) },
    { label: "Items Sold", value: String(itemsSold) },
    { label: "Low Stock Items", value: String(lowStock) },
  ];

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto max-w-6xl">
        <PageTitle title="Dashboard" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-sm text-slate-500">{stat.label}</div>
              <div className="mt-2 text-3xl font-bold text-slate-900">{stat.value}</div>
            </div>
          ))}
        </div>

        <h2 className="mt-8 mb-3 text-lg font-bold text-slate-900">Recent Sales</h2>
        <RecentSales sales={sales.slice(0, 12)} />
      </div>
    </main>
  );
}
