"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { copyYesterdaysMenu, saveTodaysMenu, updateMenuPrice } from "@/app/actions/menu";
import { Button, ErrorText, Input, Spinner, SuccessText } from "@/components/ui";
import { relationName } from "@/lib/utils/format";
import type { ProductWithCategory } from "@/types/database";

export function TodayMenuPicker({
  products,
  selectedIds,
  menuDate,
}: {
  products: ProductWithCategory[];
  selectedIds: string[];
  menuDate: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(selectedIds));
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(products.map((product) => [product.id, String(Math.round(Number(product.price)))]))
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((product) => {
      if (!product.is_active) return false;
      const category = relationName(product.categories);
      return !q || product.name.toLowerCase().includes(q) || category.toLowerCase().includes(q);
    });
  }, [products, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, ProductWithCategory[]>();
    for (const product of filtered) {
      const category = relationName(product.categories);
      const list = map.get(category) ?? [];
      list.push(product);
      map.set(category, list);
    }
    return [...map.entries()];
  }, [filtered]);

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSuccess(null);
  }

  function selectVisible(on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const product of filtered) {
        if (on) next.add(product.id);
        else next.delete(product.id);
      }
      return next;
    });
    setSuccess(null);
  }

  async function onSave() {
    setPending(true);
    setError(null);
    setSuccess(null);
    const result = await saveTodaysMenu(
      [...selected].map((id) => ({
        id,
        price: Number(prices[id]),
      }))
    );
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess(`Today's menu saved (${result.count ?? selected.size} items).`);
    router.refresh();
  }

  async function onCopyYesterday() {
    setPending(true);
    setError(null);
    setSuccess(null);
    const result = await copyYesterdaysMenu();
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess(`Copied yesterday's menu (${result.count ?? 0} items).`);
    router.refresh();
  }

  async function onPriceBlur(productId: string) {
    const price = Number(prices[productId]);
    if (!Number.isFinite(price) || price <= 0) {
      setError("Price must be a positive number.");
      return;
    }
    const original = products.find((product) => product.id === productId);
    if (original && Number(original.price) === price) return;
    const result = await updateMenuPrice(productId, price);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSuccess(`Price updated for the selected item.`);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Choose what is being served today ({menuDate}). You can also change the price for each item. Cashiers will see
        these items first on POS and on the Menu page.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search products..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="max-w-sm"
        />
        <Button variant="secondary" onClick={() => selectVisible(true)} disabled={pending}>
          Select visible
        </Button>
        <Button variant="secondary" onClick={() => selectVisible(false)} disabled={pending}>
          Clear visible
        </Button>
        <Button variant="ghost" onClick={onCopyYesterday} disabled={pending}>
          Copy yesterday
        </Button>
        <span className="text-sm font-medium text-slate-600">{selected.size} selected</span>
      </div>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {success ? <SuccessText>{success}</SuccessText> : null}

      <div className="space-y-6">
        {grouped.map(([category, items]) => (
          <section key={category} className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 font-semibold text-slate-900">{category}</h2>
            <ul className="grid gap-2 md:grid-cols-2">
              {items.map((product) => {
                const checked = selected.has(product.id);
                return (
                  <li key={product.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                      <input type="checkbox" checked={checked} onChange={() => toggle(product.id)} />
                      <span className="min-w-0 flex-1 font-medium text-slate-900">{product.name}</span>
                    </label>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="text-xs text-slate-500">Rs.</span>
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        value={prices[product.id] ?? ""}
                        onChange={(event) => {
                          setPrices((current) => ({ ...current, [product.id]: event.target.value }));
                          setSuccess(null);
                        }}
                        onBlur={() => onPriceBlur(product.id)}
                        className="h-9 w-24 text-right"
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {grouped.length === 0 ? <p className="text-slate-500">No active products found.</p> : null}
      </div>

      <div className="sticky bottom-4 flex justify-end">
        <Button onClick={onSave} disabled={pending} size="lg">
          {pending ? (
            <>
              <Spinner className="text-white" /> Saving...
            </>
          ) : (
            "Save today's menu"
          )}
        </Button>
      </div>
    </div>
  );
}
