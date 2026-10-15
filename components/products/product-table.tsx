"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { deleteProduct, setProductActive } from "@/app/actions/products";
import { Input } from "@/components/ui";
import { formatMoney, relationName } from "@/lib/utils/format";
import type { ProductWithCategory } from "@/types/database";

export function ProductTable({ products }: { products: ProductWithCategory[] }) {
  const [query, setQuery] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((product) => {
      const category = relationName(product.categories);
      return product.name.toLowerCase().includes(q) || category.toLowerCase().includes(q);
    });
  }, [products, query]);

  async function onDeactivate(id: string, active: boolean) {
    setPendingId(id);
    setMessage(null);
    const result = await setProductActive(id, !active);
    setPendingId(null);
    if (!result.ok) setMessage(result.error);
  }

  async function onDelete(id: string) {
    if (!window.confirm("Delete this product? If it appears in past sales it will be deactivated instead.")) {
      return;
    }
    setPendingId(id);
    setMessage(null);
    const result = await deleteProduct(id);
    setPendingId(null);
    if (!result.ok) setMessage(result.error);
  }

  return (
    <div className="space-y-4">
      <Input
        placeholder="Search products..."
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="max-w-sm"
      />
      {message ? <p className="text-sm text-amber-800">{message}</p> : null}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Price</th>
              <th className="px-4 py-3 font-semibold">Stock</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((product) => (
              <tr key={product.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium text-slate-900">{product.name}</td>
                <td className="px-4 py-3 text-slate-600">{relationName(product.categories)}</td>
                <td className="px-4 py-3">{formatMoney(product.price)}</td>
                <td className="px-4 py-3">{product.stock}</td>
                <td className="px-4 py-3">
                  <span className={product.is_active ? "text-emerald-700" : "text-slate-500"}>
                    {product.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/products/${product.id}/edit`} className="text-sm font-semibold text-teal-700 hover:underline">
                      Edit
                    </Link>
                    <button
                      type="button"
                      className="text-sm font-semibold text-slate-600 hover:underline"
                      disabled={pendingId === product.id}
                      onClick={() => onDeactivate(product.id, product.is_active)}
                    >
                      {product.is_active ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      className="text-sm font-semibold text-red-600 hover:underline"
                      disabled={pendingId === product.id}
                      onClick={() => onDelete(product.id)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No products found.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
