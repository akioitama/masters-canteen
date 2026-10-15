"use client";

import { useState } from "react";
import { deleteSale } from "@/app/actions/sales";

export function DeleteSaleButton({ saleId }: { saleId: number }) {
  const [pending, setPending] = useState(false);

  async function onDelete() {
    if (!window.confirm(`Delete order #${saleId}? Stock for its items will be added back.`)) {
      return;
    }
    setPending(true);
    const result = await deleteSale(saleId);
    setPending(false);
    if (!result.ok) {
      window.alert(result.error);
    }
  }

  return (
    <button
      type="button"
      className="text-sm font-semibold text-red-600 hover:underline disabled:opacity-50"
      disabled={pending}
      onClick={onDelete}
    >
      {pending ? "Deleting..." : "Delete"}
    </button>
  );
}
