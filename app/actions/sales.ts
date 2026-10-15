"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/utils/errors";
import type { PaymentMethod } from "@/types/database";

type CartLine = { productId: string; quantity: number };

export async function completeSale(input: {
  items: CartLine[];
  discount: number;
  paymentMethod: PaymentMethod;
}): Promise<{ ok: true; saleId: number } | { ok: false; error: string }> {
  await requireUser();
  const supabase = await createClient();

  if (!input.items.length) {
    return { ok: false, error: "The cart is empty." };
  }

  if (input.paymentMethod !== "cash" && input.paymentMethod !== "card") {
    return { ok: false, error: "Please choose Cash or Card." };
  }

  if (!Number.isFinite(input.discount) || input.discount < 0) {
    return { ok: false, error: "Discount cannot be negative." };
  }

  const payload = {
    p_items: input.items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
    })),
    p_discount: input.discount,
    p_payment_method: input.paymentMethod,
    p_counter_id: 1,
  };

  const { data, error } = await supabase.rpc("complete_sale", payload);

  if (error) {
    return { ok: false, error: friendlyError(error, "Sale could not be completed.") };
  }

  const saleId = Number(
    data && typeof data === "object" && "sale_id" in data ? data.sale_id : data
  );

  if (!saleId) {
    return { ok: false, error: "Sale could not be completed." };
  }

  return { ok: true, saleId };
}

function isMissingRpc(error: { message?: string; code?: string } | null) {
  const raw = `${error?.code ?? ""} ${error?.message ?? ""}`.toLowerCase();
  return raw.includes("delete_sale") || raw.includes("42883") || raw.includes("schema cache");
}

async function deleteSaleWithAdmin(saleId: number): Promise<{ ok: true } | { ok: false; error: string }> {
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return { ok: false, error: "Database is not configured. Check .env.local." };
  }

  const { data: sale, error: saleError } = await admin.from("sales").select("id").eq("id", saleId).maybeSingle();
  if (saleError) {
    return { ok: false, error: friendlyError(saleError, "Order could not be deleted.") };
  }
  if (!sale) {
    return { ok: false, error: "That order could not be found." };
  }

  const { data: items, error: itemsError } = await admin
    .from("sale_items")
    .select("product_id, quantity")
    .eq("sale_id", saleId);

  if (itemsError) {
    return { ok: false, error: friendlyError(itemsError, "Order could not be deleted.") };
  }

  const quantities = new Map<string, number>();
  for (const item of items ?? []) {
    if (!item.product_id) continue;
    quantities.set(item.product_id, (quantities.get(item.product_id) ?? 0) + Number(item.quantity));
  }

  for (const [productId, quantity] of quantities) {
    const { data: product, error: productError } = await admin
      .from("products")
      .select("stock")
      .eq("id", productId)
      .maybeSingle();
    if (productError) {
      return { ok: false, error: friendlyError(productError, "Stock could not be restored.") };
    }
    if (!product) continue;

    const { error: stockError } = await admin
      .from("products")
      .update({ stock: Number(product.stock) + quantity })
      .eq("id", productId);
    if (stockError) {
      return { ok: false, error: friendlyError(stockError, "Stock could not be restored.") };
    }
  }

  const { error: txError } = await admin
    .from("inventory_transactions")
    .delete()
    .eq("transaction_type", "sale")
    .eq("reference_id", String(saleId));
  if (txError) {
    return { ok: false, error: friendlyError(txError, "Order could not be deleted.") };
  }

  const { error: deleteError } = await admin.from("sales").delete().eq("id", saleId);
  if (deleteError) {
    return { ok: false, error: friendlyError(deleteError, "Order could not be deleted.") };
  }

  return { ok: true };
}

export async function deleteSale(saleId: number): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();

  if (!Number.isInteger(saleId) || saleId <= 0) {
    return { ok: false, error: "That order could not be found." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_sale", { p_sale_id: saleId });

  if (error) {
    if (!isMissingRpc(error)) {
      return { ok: false, error: friendlyError(error, "Order could not be deleted.") };
    }
    const fallback = await deleteSaleWithAdmin(saleId);
    if (!fallback.ok) return fallback;
  }

  revalidatePath("/dashboard");
  revalidatePath("/sales");
  revalidatePath("/my-sales");
  revalidatePath("/pos");
  revalidatePath("/inventory");
  revalidatePath(`/sales/${saleId}`);
  revalidatePath(`/receipt/${saleId}`);
  return { ok: true };
}
