import { InventoryManager } from "@/components/inventory/inventory-manager";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function InventoryPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("id, name, category_id, price, stock, low_stock_threshold, is_active, created_at, updated_at")
    .order("name");

  if (error) {
    return (
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <p className="text-red-700">Inventory could not be loaded.</p>
      </main>
    );
  }

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto max-w-6xl">
        <PageTitle title="Inventory" />
        <InventoryManager products={data ?? []} />
      </div>
    </main>
  );
}
