import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";

export default async function HomePage() {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }
  redirect(session.profile.role === "admin" ? "/dashboard" : "/pos");
}
