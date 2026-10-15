"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { todayDateInput } from "@/lib/utils/format";

type ActionResult = { ok: true; count?: number } | { ok: false; error: string };

function menuSetupError(error: { message?: string; code?: string } | null) {
  const raw = `${error?.code ?? ""} ${error?.message ?? ""}`.toLowerCase();
  if (
    raw.includes("daily_menu") ||
    raw.includes("set_daily_menu") ||
    raw.includes("42p01") ||
    raw.includes("42883") ||
    raw.includes("schema cache")
  ) {
    return "Today's menu table is missing. Run supabase/daily_menu.sql in the Supabase SQL Editor, then try again.";
  }
  return null;
}

export async function saveTodaysMenu(
  items: Array<{ id: string; price?: number }>
): Promise<ActionResult> {
  await requireAdmin();
  const today = todayDateInput();
  const unique = new Map<string, number | undefined>();
  for (const item of items) {
    if (item.id) unique.set(item.id, item.price);
  }
  const ids = [...unique.keys()];

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return { ok: false, error: "Database is not configured. Check .env.local." };
  }

  const { error: deleteError } = await admin.from("daily_menu_items").delete().eq("menu_date", today);
  if (deleteError) {
    return {
      ok: false,
      error: menuSetupError(deleteError) ?? "Today's menu could not be saved.",
    };
  }

  if (ids.length) {
    const { error: insertError } = await admin.from("daily_menu_items").insert(
      ids.map((product_id) => ({ menu_date: today, product_id }))
    );
    if (insertError) {
      return {
        ok: false,
        error: menuSetupError(insertError) ?? "Today's menu could not be saved.",
      };
    }
  }

  for (const [id, price] of unique) {
    if (price === undefined) continue;
    if (!Number.isFinite(price) || price <= 0) {
      return { ok: false, error: `Price must be a positive number.` };
    }
    const { error: priceError } = await admin.from("products").update({ price }).eq("id", id);
    if (priceError) {
      return { ok: false, error: "Menu was saved but a price could not be updated." };
    }
  }

  revalidatePath("/menu");
  revalidatePath("/pos");
  revalidatePath("/products");
  return { ok: true, count: ids.length };
}

export async function updateMenuPrice(productId: string, price: number): Promise<ActionResult> {
  await requireAdmin();
  if (!Number.isFinite(price) || price <= 0) {
    return { ok: false, error: "Price must be a positive number." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ price }).eq("id", productId);
  if (error) {
    const admin = createAdminClient();
    const { error: adminError } = await admin.from("products").update({ price }).eq("id", productId);
    if (adminError) {
      return { ok: false, error: "Price could not be updated." };
    }
  }

  revalidatePath("/menu");
  revalidatePath("/pos");
  revalidatePath("/products");
  return { ok: true };
}

export async function copyYesterdaysMenu(): Promise<ActionResult> {
  await requireAdmin();
  const admin = createAdminClient();
  const today = todayDateInput();
  const [year, month, day] = today.split("-").map(Number);
  const yesterdayDate = new Date(Date.UTC(year, month - 1, day));
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const yesterday = yesterdayDate.toISOString().slice(0, 10);

  const { data, error } = await admin.from("daily_menu_items").select("product_id").eq("menu_date", yesterday);
  if (error) {
    return {
      ok: false,
      error: menuSetupError(error) ?? "Yesterday's menu could not be loaded.",
    };
  }

  const ids = (data ?? []).map((row) => ({ id: row.product_id }));
  if (!ids.length) {
    return { ok: false, error: "There is no menu from yesterday to copy." };
  }

  return saveTodaysMenu(ids);
}
