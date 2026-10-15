import Link from "next/link";
import { DeleteSaleButton } from "@/components/sales/delete-sale-button";
import { SalesFilters } from "@/components/sales/sales-filters";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { dayRangeIso, formatDate, formatMoney, paymentLabel, relationName, todayDateInput } from "@/lib/utils/format";
import type { SaleWithCashier } from "@/types/database";

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; payment?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const date = params.date ?? todayDateInput();
  const payment = params.payment ?? "";
  const range = dayRangeIso(date);

  const supabase = await createClient();
  let query = supabase
    .from("sales")
    .select("id, cashier_id, counter_id, subtotal, discount, total, payment_method, created_at, profiles(name, email)")
    .gte("created_at", range.start)
    .lte("created_at", range.end)
    .order("created_at", { ascending: false });

  if (payment) query = query.eq("payment_method", payment);

  const { data, error } = await query;
  const sales = (data ?? []) as SaleWithCashier[];

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto max-w-6xl">
        <PageTitle title="Sales" />
        <SalesFilters date={date} payment={payment} basePath="/sales" />
        {error ? (
          <p className="text-red-700">Sales could not be loaded.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Cashier</th>
                  <th className="px-4 py-3 font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <Link href={`/sales/${sale.id}`} className="font-semibold text-teal-700 hover:underline">
                        {sale.id}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{formatDate(sale.created_at)}</td>
                    <td className="px-4 py-3">{relationName(sale.profiles)}</td>
                    <td className="px-4 py-3">{formatMoney(sale.total)}</td>
                    <td className="px-4 py-3">{paymentLabel(sale.payment_method)}</td>
                    <td className="px-4 py-3">
                      <DeleteSaleButton saleId={sale.id} />
                    </td>
                  </tr>
                ))}
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No sales found for this filter.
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
