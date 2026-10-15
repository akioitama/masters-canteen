import { CategoryManager } from "@/components/categories/category-manager";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function CategoriesPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, name, created_at").order("name");

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto max-w-6xl">
        <PageTitle title="Categories" />
        <CategoryManager categories={data ?? []} />
      </div>
    </main>
  );
}
