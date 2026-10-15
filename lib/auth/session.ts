import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, SessionUser, UserRole } from "@/types/database";

export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, name, email, role, counter_id, created_at")
    .eq("id", user.id)
    .single();

  if (error || !profile) return null;

  return {
    id: user.id,
    email: user.email ?? profile.email,
    profile: profile as Profile,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireRole(role: UserRole): Promise<SessionUser> {
  const session = await requireUser();
  if (session.profile.role !== role) {
    redirect(session.profile.role === "admin" ? "/dashboard" : "/pos");
  }
  return session;
}

export async function requireAdmin(): Promise<SessionUser> {
  return requireRole("admin");
}
