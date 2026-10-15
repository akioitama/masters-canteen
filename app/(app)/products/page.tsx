import Link from "next/link";
import { ProductTable } from "@/components/products/product-table";
import { Button, PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { ProductWithCategory } from "@/types/database";

export default async function ProductsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("id, name, category_id, price, stock, low_stock_threshold, is_active, created_at, updated_at, categories(id, name)")
    .order("name");

  if (error) {
    return (
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <p className="text-red-700">Products could not be loaded.</p>
      </main>
    );
  }

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto max-w-6xl">
        <PageTitle
          title="Products"
          actions={
            <Link href="/products/new">
              <Button>+ Add Product</Button>
            </Link>
          }
        />
        <ProductTable products={(data ?? []) as ProductWithCategory[]} />
      </div>
    </main>
  );
}
