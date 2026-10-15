import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatMoney, formatTime, paymentLabel } from "@/lib/utils/format";
import { PageTitle } from "@/components/ui";
import type { Sale } from "@/types/database";

export default async function MySalesPage() {
  const session = await requireUser();
  if (session.profile.role !== "cashier") {
    // Admins can still view their own sales if they used POS.
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sales")
    .select("id, cashier_id, counter_id, subtotal, discount, total, payment_method, created_at")
    .eq("cashier_id", session.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const sales = (data ?? []) as Sale[];

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto max-w-6xl">
        <PageTitle title="My Sales" />
        {error ? (
          <p className="text-red-700">Sales could not be loaded.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <Link href={`/receipt/${sale.id}`} className="font-semibold text-teal-700 hover:underline">
                        {sale.id}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{formatDate(sale.created_at)}</td>
                    <td className="px-4 py-3">{formatMoney(sale.total)}</td>
                    <td className="px-4 py-3">{paymentLabel(sale.payment_method)}</td>
                    <td className="px-4 py-3">{formatTime(sale.created_at)}</td>
                  </tr>
                ))}
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      You have not completed any sales yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
