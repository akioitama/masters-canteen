"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/utils/errors";

type ActionResult = { ok: true } | { ok: false; error: string };

export async function createCategory(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const name = String(formData.get("name") ?? "").trim();

  if (!name) return { ok: false, error: "Category name is required." };

  const { error } = await supabase.from("categories").insert({ name });
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "A category with this name already exists." };
    }
    return { ok: false, error: friendlyError(error, "Category could not be saved.") };
  }

  revalidatePath("/categories");
  revalidatePath("/products");
  revalidatePath("/pos");
  return { ok: true };
}

export async function deleteCategory(categoryId: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", categoryId);

  if ((count ?? 0) > 0) {
    return { ok: false, error: "This category cannot be deleted because products use it." };
  }

  const { error } = await supabase.from("categories").delete().eq("id", categoryId);
  if (error) {
    return { ok: false, error: friendlyError(error, "Category could not be deleted.") };
  }

  revalidatePath("/categories");
  return { ok: true };
}
