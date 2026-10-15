"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/utils/errors";

type ActionResult = { ok: true; stock?: number } | { ok: false; error: string };

export async function addStock(productId: string, quantity: number): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, error: "Quantity must be a positive whole number." };
  }

  const { data, error } = await supabase.rpc("add_stock", {
    p_product_id: productId,
    p_quantity: quantity,
  });

  if (error) {
    return { ok: false, error: friendlyError(error, "Stock could not be updated.") };
  }

  revalidatePath("/inventory");
  revalidatePath("/products");
  revalidatePath("/pos");
  revalidatePath("/dashboard");
  return { ok: true, stock: Number(data) };
}
