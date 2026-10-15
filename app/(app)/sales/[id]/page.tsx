import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatMoney, formatTime, paymentLabel, relationName } from "@/lib/utils/format";
import type { SaleDetail } from "@/types/database";

export default async function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();

  const { data: sale } = await supabase
    .from("sales")
    .select(
      "id, cashier_id, counter_id, subtotal, discount, total, payment_method, created_at, profiles(name, email), sale_items(id, sale_id, product_id, product_name, quantity, unit_price, total_price)"
    )
    .eq("id", Number(id))
    .single();

  if (!sale) notFound();
  const detail = sale as SaleDetail;

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6">
      <div className="mx-auto max-w-3xl">
        <PageTitle
          title={`Order #${detail.id}`}
          actions={
            <Link href={`/receipt/${detail.id}`} className="text-sm font-semibold text-teal-700 hover:underline">
              View receipt
            </Link>
          }
        />
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-slate-500">Date</dt>
              <dd className="font-medium">
                {formatDate(detail.created_at)} {formatTime(detail.created_at)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Cashier</dt>
              <dd className="font-medium">{relationName(detail.profiles)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Payment</dt>
              <dd className="font-medium">{paymentLabel(detail.payment_method)}</dd>
            </div>
          </dl>
          <table className="mt-6 min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 font-semibold">Item</th>
                <th className="py-2 font-semibold">Qty</th>
                <th className="py-2 font-semibold">Price</th>
                <th className="py-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {detail.sale_items.map((item) => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="py-2">{item.product_name}</td>
                  <td className="py-2">{item.quantity}</td>
                  <td className="py-2">{formatMoney(item.unit_price)}</td>
                  <td className="py-2 text-right">{formatMoney(item.total_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatMoney(detail.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Discount</span>
              <span>{formatMoney(detail.discount)}</span>
            </div>
            <div className="flex justify-between text-base font-bold">
              <span>Total</span>
              <span>{formatMoney(detail.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
