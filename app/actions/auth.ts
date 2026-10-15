"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(email: string, password: string) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    const message = error.message.toLowerCase();
    if (
      message.includes("fetch failed") ||
      message.includes("failed to fetch") ||
      message.includes("network") ||
      error.name === "AuthRetryableFetchError"
    ) {
      return {
        ok: false as const,
        error: "Cannot reach the database. Open your Supabase project (it may be paused) and check NEXT_PUBLIC_SUPABASE_URL.",
      };
    }
    if (message.includes("invalid api key") || message.includes("jwt")) {
      return { ok: false as const, error: "Database API key is invalid. Check .env.local and restart the server." };
    }
    if (message.includes("email not confirmed")) {
      return { ok: false as const, error: "This email is not confirmed yet. Confirm the user in Supabase Auth." };
    }
    if (
      message.includes("invalid login") ||
      message.includes("invalid email") ||
      message.includes("invalid credentials")
    ) {
      return { ok: false as const, error: "Invalid email or password." };
    }
    return { ok: false as const, error: error.message };
  }

  revalidatePath("/", "layout");
  return { ok: true as const };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function revalidateApp() {
  revalidatePath("/", "layout");
}
