import { notFound } from "next/navigation";
import { ProductForm } from "@/components/products/product-form";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: product }, { data: categories }] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, category_id, price, stock, low_stock_threshold, is_active, created_at, updated_at")
      .eq("id", id)
      .single(),
    supabase.from("categories").select("id, name, created_at").order("name"),
  ]);

  if (!product) notFound();

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto max-w-6xl">
        <PageTitle title="Edit Product" />
        <ProductForm categories={categories ?? []} product={product} />
      </div>
    </main>
  );
}
