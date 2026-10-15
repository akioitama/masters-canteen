import { DeleteSaleButton } from "@/components/sales/delete-sale-button";
import { formatMoney, formatTime, paymentLabel, relationName } from "@/lib/utils/format";
import type { SaleWithCashier } from "@/types/database";

export function RecentSales({ sales }: { sales: SaleWithCashier[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            <th className="px-4 py-3 font-semibold">Order</th>
            <th className="px-4 py-3 font-semibold">Cashier</th>
            <th className="px-4 py-3 font-semibold">Total</th>
            <th className="px-4 py-3 font-semibold">Payment</th>
            <th className="px-4 py-3 font-semibold">Time</th>
            <th className="px-4 py-3 font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {sales.map((sale) => (
            <tr key={sale.id} className="border-b border-slate-100 last:border-0">
              <td className="px-4 py-3 font-medium">{sale.id}</td>
              <td className="px-4 py-3">{relationName(sale.profiles)}</td>
              <td className="px-4 py-3">{formatMoney(sale.total)}</td>
              <td className="px-4 py-3">{paymentLabel(sale.payment_method)}</td>
              <td className="px-4 py-3">{formatTime(sale.created_at)}</td>
              <td className="px-4 py-3">
                <DeleteSaleButton saleId={sale.id} />
              </td>
            </tr>
          ))}
          {sales.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                No sales yet today.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
