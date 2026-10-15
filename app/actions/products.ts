"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/utils/errors";

type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

export async function createProduct(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const categoryId = String(formData.get("category_id") ?? "");
  const price = Number(formData.get("price"));
  const stock = Number(formData.get("stock"));
  const threshold = Number(formData.get("low_stock_threshold"));

  if (!name) return { ok: false, error: "Product name is required." };
  if (!categoryId) return { ok: false, error: "Please choose a category." };
  if (!Number.isFinite(price) || price <= 0) {
    return { ok: false, error: "Price must be a positive number." };
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return { ok: false, error: "Stock must be a whole number of 0 or more." };
  }
  if (!Number.isInteger(threshold) || threshold < 0) {
    return { ok: false, error: "Low stock threshold cannot be negative." };
  }

  const { data, error } = await supabase
    .from("products")
    .insert({
      name,
      category_id: categoryId,
      price,
      stock,
      low_stock_threshold: threshold,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: friendlyError(error, "Product could not be saved.") };
  }

  revalidatePath("/products");
  revalidatePath("/inventory");
  revalidatePath("/pos");
  revalidatePath("/dashboard");
  return { ok: true, id: data.id };
}

export async function updateProduct(productId: string, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const categoryId = String(formData.get("category_id") ?? "");
  const price = Number(formData.get("price"));
  const threshold = Number(formData.get("low_stock_threshold"));
  const isActive = formData.get("is_active") === "on" || formData.get("is_active") === "true";

  if (!name) return { ok: false, error: "Product name is required." };
  if (!categoryId) return { ok: false, error: "Please choose a category." };
  if (!Number.isFinite(price) || price <= 0) {
    return { ok: false, error: "Price must be a positive number." };
  }
  if (!Number.isInteger(threshold) || threshold < 0) {
    return { ok: false, error: "Low stock threshold cannot be negative." };
  }

  const { error } = await supabase
    .from("products")
    .update({
      name,
      category_id: categoryId,
      price,
      low_stock_threshold: threshold,
      is_active: isActive,
    })
    .eq("id", productId);

  if (error) {
    return { ok: false, error: friendlyError(error, "Product could not be saved.") };
  }

  revalidatePath("/products");
  revalidatePath("/inventory");
  revalidatePath("/pos");
  revalidatePath("/dashboard");
  return { ok: true, id: productId };
}

export async function setProductActive(productId: string, isActive: boolean): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const { error } = await supabase.from("products").update({ is_active: isActive }).eq("id", productId);
  if (error) {
    return { ok: false, error: friendlyError(error, "Product status could not be updated.") };
  }

  revalidatePath("/products");
  revalidatePath("/pos");
  return { ok: true };
}

export async function deleteProduct(productId: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const { count } = await supabase
    .from("sale_items")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId);

  if ((count ?? 0) > 0) {
    const { error } = await supabase.from("products").update({ is_active: false }).eq("id", productId);
    if (error) {
      return { ok: false, error: friendlyError(error, "Product could not be deactivated.") };
    }
    revalidatePath("/products");
    revalidatePath("/pos");
    return { ok: false, error: "This product appears in past sales, so it was deactivated instead of deleted." };
  }

  const { error: txError } = await supabase.from("inventory_transactions").delete().eq("product_id", productId);
  if (txError) {
    return { ok: false, error: friendlyError(txError, "Product could not be deleted.") };
  }

  const { error } = await supabase.from("products").delete().eq("id", productId);
  if (error) {
    return { ok: false, error: friendlyError(error, "Product could not be deleted.") };
  }

  revalidatePath("/products");
  revalidatePath("/inventory");
  revalidatePath("/pos");
  return { ok: true };
}
