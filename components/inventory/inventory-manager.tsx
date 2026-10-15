"use client";

import { useState } from "react";
import { addStock } from "@/app/actions/inventory";
import { Button, ErrorText, Input, Spinner } from "@/components/ui";
import type { Product } from "@/types/database";

function stockStatus(product: Product) {
  if (product.stock <= 0) return { label: "OUT OF STOCK", className: "text-red-600" };
  if (product.stock <= product.low_stock_threshold) return { label: "LOW STOCK", className: "text-amber-700" };
  return { label: "Good", className: "text-emerald-700" };
}

export function InventoryManager({ products }: { products: Product[] }) {
  const [selected, setSelected] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState("10");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onAdd() {
    if (!selected) return;
    const qty = Number(quantity);
    setPending(true);
    setError(null);
    const result = await addStock(selected.id, qty);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSelected(null);
    setQuantity("10");
  }

  return (
    <div className="space-y-4">
      {error ? <ErrorText>{error}</ErrorText> : null}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Product</th>
              <th className="px-4 py-3 font-semibold">Current Stock</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const status = stockStatus(product);
              return (
                <tr key={product.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-900">{product.name}</td>
                  <td className="px-4 py-3">{product.stock}</td>
                  <td className={`px-4 py-3 font-semibold ${status.className}`}>{status.label}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      className="text-sm font-semibold text-teal-700 hover:underline"
                      onClick={() => {
                        setSelected(product);
                        setError(null);
                      }}
                    >
                      Add Stock
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected ? (
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">{selected.name}</h2>
          <p className="mt-1 text-sm text-slate-600">Current Stock: {selected.stock}</p>
          <label className="mt-4 mb-1.5 block text-sm font-medium text-slate-700" htmlFor="add-qty">
            Add Quantity
          </label>
          <Input
            id="add-qty"
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
          <div className="mt-4 flex gap-3">
            <Button onClick={onAdd} disabled={pending}>
              {pending ? (
                <>
                  <Spinner className="text-white" /> Adding...
                </>
              ) : (
                "Add Stock"
              )}
            </Button>
            <Button variant="secondary" onClick={() => setSelected(null)} disabled={pending}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
