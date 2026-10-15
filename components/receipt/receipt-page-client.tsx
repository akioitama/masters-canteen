"use client";

import { ReceiptView } from "@/components/receipt/receipt-view";
import { Button } from "@/components/ui";
import type { SaleDetail } from "@/types/database";

export function ReceiptPageClient({ sale, cashierName }: { sale: SaleDetail; cashierName: string }) {
  return (
    <div className="min-h-screen bg-slate-100">
      <div className="no-print mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-4">
        <Button variant="secondary" onClick={() => window.history.back()}>
          Back
        </Button>
        <Button onClick={() => window.print()}>Print</Button>
      </div>
      <ReceiptView sale={sale} cashierName={cashierName} />
    </div>
  );
}
