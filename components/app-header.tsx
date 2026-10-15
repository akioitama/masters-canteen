"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils/cn";
import type { Profile } from "@/types/database";

const ADMIN_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/pos", label: "POS" },
  { href: "/menu", label: "Menu" },
  { href: "/products", label: "Products" },
  { href: "/categories", label: "Categories" },
  { href: "/inventory", label: "Inventory" },
  { href: "/sales", label: "Sales" },
  { href: "/users", label: "Users" },
];

const CASHIER_LINKS = [
  { href: "/pos", label: "POS" },
  { href: "/menu", label: "Menu" },
  { href: "/my-sales", label: "My Sales" },
];

export function AppHeader({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const links = profile.role === "admin" ? ADMIN_LINKS : CASHIER_LINKS;
  const isPos = pathname === "/pos";

  return (
    <header className={cn("border-b border-slate-200 bg-white print:hidden", isPos ? "shrink-0" : "")}>
      <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-6">
        <div className="flex items-center gap-6">
          <Link href={profile.role === "admin" ? "/dashboard" : "/pos"} className="text-lg font-bold tracking-tight text-teal-800">
            CANTEEN POS
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {links.map((link) => {
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-md px-3 py-2 text-sm font-medium",
                    active ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {profile.role === "admin" ? (
            <span className="text-slate-500">Admin</span>
          ) : null}
          <span className="hidden font-medium text-slate-800 sm:inline">{profile.name}</span>
          <form action={signOut}>
            <Button variant="secondary" size="sm" type="submit">
              Logout
            </Button>
          </form>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 py-2 md:hidden">
        {links.map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium",
                active ? "bg-teal-50 text-teal-800" : "text-slate-600"
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
