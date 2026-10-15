"use client";

import { formatMoney, formatReceiptDate, formatTime, paymentLabel } from "@/lib/utils/format";
import type { SaleDetail } from "@/types/database";

export function ReceiptView({ sale, cashierName }: { sale: SaleDetail; cashierName: string }) {
  return (
    <div className="receipt mx-auto w-[80mm] bg-white px-3 py-4 font-mono text-[12px] leading-5 text-black">
      <div className="text-center">
        <div>================================</div>
        <div className="my-1 text-sm font-bold tracking-wide">SYSTEMS LIMITED CANTEEN</div>
        <div>================================</div>
      </div>

      <div className="mt-3 space-y-0.5">
        <div>Order #: {sale.id}</div>
        <div>Date: {formatReceiptDate(sale.created_at)}</div>
        <div>Time: {formatTime(sale.created_at)}</div>
        <div>Cashier: {cashierName}</div>
      </div>

      <div className="my-3">--------------------------------</div>

      {sale.sale_items.map((item) => (
        <div key={item.id} className="mb-2">
          <div className="font-semibold">{item.product_name}</div>
          <div className="flex justify-between">
            <span>
              {item.quantity} x {formatMoney(item.unit_price)}
            </span>
            <span>{formatMoney(item.total_price)}</span>
          </div>
        </div>
      ))}

      <div className="my-3">--------------------------------</div>

      <div className="flex justify-between">
        <span>Subtotal</span>
        <span>{formatMoney(sale.subtotal)}</span>
      </div>
      <div className="flex justify-between">
        <span>Discount</span>
        <span>{formatMoney(sale.discount)}</span>
      </div>
      <div className="flex justify-between text-sm font-bold">
        <span>TOTAL</span>
        <span>{formatMoney(sale.total)}</span>
      </div>

      <div className="mt-3">Payment: {paymentLabel(sale.payment_method).toUpperCase()}</div>
      <div className="mt-4 text-center">Thank You!</div>
      <div className="mt-1 text-center text-[10px]">Powered by Masters Kitchen and Events</div>
      <div className="text-center">================================</div>
    </div>
  );
}
