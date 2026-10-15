"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/utils/errors";

type ActionResult = { ok: true } | { ok: false; error: string };

export async function createCashier(formData: FormData): Promise<ActionResult> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "cashier");

  if (!name) return { ok: false, error: "Name is required." };
  if (!email || !email.includes("@")) return { ok: false, error: "A valid email is required." };
  if (password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };
  if (role !== "admin" && role !== "cashier") {
    return { ok: false, error: "Role must be admin or cashier." };
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        name,
        role,
        counter_id: role === "cashier" ? 1 : null,
      },
    });

    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("already")) {
        return { ok: false, error: "A user with this email already exists." };
      }
      return { ok: false, error: friendlyError(error, "User could not be created.") };
    }
  } catch (error) {
    return { ok: false, error: friendlyError(error, "User could not be created.") };
  }

  revalidatePath("/users");
  return { ok: true };
}

export async function updateCashier(userId: string, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();

  if (!name) return { ok: false, error: "Name is required." };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).single();
  if (!profile) return { ok: false, error: "User could not be found." };

  const { error } = await supabase
    .from("profiles")
    .update({
      name,
      counter_id: profile.role === "cashier" ? 1 : null,
    })
    .eq("id", userId);

  if (error) {
    return { ok: false, error: friendlyError(error, "User could not be updated.") };
  }

  revalidatePath("/users");
  return { ok: true };
}
