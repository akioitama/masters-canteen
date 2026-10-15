"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { completeSale } from "@/app/actions/sales";
import { ConfirmBar, Modal } from "@/components/modal";
import { Button, ErrorText, Input, Spinner } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { formatMoney } from "@/lib/utils/format";
import type { CartItem, Category, PaymentMethod, Product } from "@/types/database";

type PosProduct = Product & { category_name?: string };

function toNumber(value: number | string) {
  return Number(value);
}

export function PosScreen({
  categories,
  initialProducts,
  todaysMenuIds,
}: {
  categories: Category[];
  initialProducts: PosProduct[];
  todaysMenuIds: string[];
}) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string>(todaysMenuIds.length ? "today" : "all");
  const todaySet = useMemo(() => new Set(todaysMenuIds), [todaysMenuIds]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountInput, setDiscountInput] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("pos-products")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const oldRow = payload.old as { id?: string };
            if (oldRow.id) {
              setProducts((current) => current.filter((product) => product.id !== oldRow.id));
            }
            return;
          }

          const row = payload.new as Product;
          setProducts((current) => {
            const index = current.findIndex((product) => product.id === row.id);
            if (index === -1) {
              return payload.eventType === "INSERT" ? [...current, row] : current;
            }
            const next = [...current];
            next[index] = { ...next[index], ...row };
            return next;
          });
          setCart((current) =>
            current.map((item) => {
              if (item.productId !== row.id) return item;
              const stock = row.stock;
              const quantity = Math.min(item.quantity, stock);
              if (quantity <= 0) return item;
              return { ...item, price: toNumber(row.price), stock, quantity, name: row.name };
            }).filter((item) => {
              if (item.productId !== row.id) return true;
              return row.is_active && row.stock > 0 && item.quantity > 0;
            })
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((product) => {
      if (!product.is_active) return false;
      if (categoryId === "today" && !todaySet.has(product.id)) return false;
      if (categoryId !== "all" && categoryId !== "today" && product.category_id !== categoryId) return false;
      if (q && !product.name.toLowerCase().includes(q)) return false;
      return true;
    });
    if (categoryId === "all") {
      return [...list].sort((a, b) => Number(todaySet.has(b.id)) - Number(todaySet.has(a.id)));
    }
    return list;
  }, [products, query, categoryId, todaySet]);

  const productMap = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);

  const liveCart = useMemo(
    () =>
      cart.map((item) => {
        const product = productMap.get(item.productId);
        return product
          ? { ...item, price: toNumber(product.price), stock: product.stock, name: product.name }
          : item;
      }),
    [cart, productMap]
  );

  const subtotal = liveCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = Math.min(Math.max(Number(discountInput) || 0, 0), subtotal);
  const total = subtotal - discount;

  const addToCart = useCallback((product: PosProduct) => {
    setError(null);
    const stock = toNumber(product.stock);
    if (stock <= 0) {
      setError("Product is out of stock.");
      return;
    }
    setCart((current) => {
      const existing = current.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.quantity >= stock) {
          setError("Not enough stock available.");
          return current;
        }
        return current.map((item) =>
          item.productId === product.id ? { ...item, quantity: item.quantity + 1, stock } : item
        );
      }
      return [
        ...current,
        {
          productId: product.id,
          name: product.name,
          price: toNumber(product.price),
          quantity: 1,
          stock,
        },
      ];
    });
  }, []);

  function setQuantity(productId: string, quantity: number) {
    setError(null);
    setCart((current) => {
      const item = current.find((entry) => entry.productId === productId);
      if (!item) return current;
      const product = productMap.get(productId);
      const stock = product ? toNumber(product.stock) : item.stock;
      if (quantity <= 0) return current.filter((entry) => entry.productId !== productId);
      if (quantity > stock) {
        setError("Not enough stock available.");
        return current;
      }
      return current.map((entry) => (entry.productId === productId ? { ...entry, quantity, stock } : entry));
    });
  }

  function removeItem(productId: string) {
    setCart((current) => current.filter((item) => item.productId !== productId));
  }

  function clearCart() {
    setCart([]);
    setDiscountInput("0");
    setError(null);
  }

  function openConfirm() {
    setError(null);
    if (!liveCart.length) {
      setError("The cart is empty.");
      return;
    }
    for (const item of liveCart) {
      if (item.quantity > item.stock) {
        setError(`Not enough stock available for ${item.name}.`);
        return;
      }
    }
    setConfirmOpen(true);
  }

  async function confirmSale() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await completeSale({
        items: liveCart.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        discount,
        paymentMethod,
      });
      if (!result.ok) {
        setError(result.error);
        setConfirmOpen(false);
        setSubmitting(false);
        return;
      }
      router.replace(`/receipt/${result.saleId}`);
    } catch {
      setError("Sale could not be completed.");
      setConfirmOpen(false);
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section className="flex min-w-0 flex-1 flex-col bg-stone-100">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <Input
            placeholder="Search products..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="max-w-sm"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto px-4 py-3">
          <CategoryChip active={categoryId === "today"} onClick={() => setCategoryId("today")}>
            Today&apos;s Menu
          </CategoryChip>
          <CategoryChip active={categoryId === "all"} onClick={() => setCategoryId("all")}>
            All
          </CategoryChip>
          {categories.map((category) => (
            <CategoryChip
              key={category.id}
              active={categoryId === category.id}
              onClick={() => setCategoryId(category.id)}
            >
              {category.name}
            </CategoryChip>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <p className="py-16 text-center text-slate-500">
              {categoryId === "today"
                ? "Today's menu is empty. Ask an admin to select today's items, or tap All."
                : "No products found."}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {filtered.map((product) => {
                const stock = toNumber(product.stock);
                const inCart = liveCart.find((item) => item.productId === product.id)?.quantity ?? 0;
                const out = stock <= 0;
                const low = !out && stock <= product.low_stock_threshold;
                const disabled = out || inCart >= stock;
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => addToCart(product)}
                    className={cn(
                      "rounded-xl border bg-white p-4 text-left shadow-sm transition",
                      out
                        ? "cursor-not-allowed border-slate-200 opacity-60"
                        : "border-slate-200 hover:border-teal-600 hover:shadow",
                      low && !out ? "border-amber-300" : ""
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-lg font-bold text-slate-900">{product.name}</div>
                      {todaySet.has(product.id) ? (
                        <span className="shrink-0 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-800">
                          Today
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 text-base font-semibold text-teal-800">{formatMoney(product.price)}</div>
                    <div className="mt-3 text-sm font-medium">
                      {out ? (
                        <span className="text-red-600">OUT OF STOCK</span>
                      ) : low ? (
                        <span className="text-amber-700">Low Stock: {stock}</span>
                      ) : (
                        <span className="text-slate-500">Stock: {stock}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <aside className="flex w-full max-w-md shrink-0 flex-col border-l border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-lg font-bold text-slate-900">Current Order</h2>
          <Button variant="ghost" size="sm" onClick={clearCart} disabled={!liveCart.length || submitting}>
            Clear
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {liveCart.length === 0 ? (
            <p className="py-10 text-center text-slate-500">Tap a product to add it.</p>
          ) : (
            <ul className="space-y-3">
              {liveCart.map((item) => (
                <li key={item.productId} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{item.name}</div>
                      <div className="text-sm text-slate-500">
                        {item.quantity} × {formatMoney(item.price)}
                      </div>
                    </div>
                    <div className="font-semibold text-slate-900">{formatMoney(item.price * item.quantity)}</div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-10 w-10 p-0 text-lg"
                      onClick={() => setQuantity(item.productId, item.quantity - 1)}
                      disabled={submitting}
                    >
                      −
                    </Button>
                    <span className="w-8 text-center font-semibold">{item.quantity}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-10 w-10 p-0 text-lg"
                      onClick={() => setQuantity(item.productId, item.quantity + 1)}
                      disabled={submitting || item.quantity >= item.stock}
                    >
                      +
                    </Button>
                    <button
                      type="button"
                      className="ml-auto text-sm font-medium text-red-600 hover:underline"
                      onClick={() => removeItem(item.productId)}
                      disabled={submitting}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-3 border-t border-slate-200 p-4">
          {error ? <ErrorText>{error}</ErrorText> : null}
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600">Subtotal</span>
            <span className="font-medium">{formatMoney(subtotal)}</span>
          </div>
          <div className="flex items-center justify-between gap-3 text-sm">
            <label className="text-slate-600" htmlFor="discount">
              Discount
            </label>
            <Input
              id="discount"
              type="number"
              min="0"
              step="1"
              value={discountInput}
              onChange={(event) => setDiscountInput(event.target.value)}
              className="h-10 w-28 text-right"
            />
          </div>
          <div className="flex items-center justify-between text-lg font-bold">
            <span>Total</span>
            <span>{formatMoney(total)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={paymentMethod === "cash" ? "primary" : "secondary"}
              size="lg"
              onClick={() => setPaymentMethod("cash")}
            >
              CASH
            </Button>
            <Button
              variant={paymentMethod === "card" ? "primary" : "secondary"}
              size="lg"
              onClick={() => setPaymentMethod("card")}
            >
              CARD
            </Button>
          </div>
          <Button
            variant="success"
            size="lg"
            className="w-full"
            onClick={openConfirm}
            disabled={submitting || !liveCart.length}
          >
            {submitting ? (
              <>
                <Spinner /> Completing...
              </>
            ) : (
              "COMPLETE SALE"
            )}
          </Button>
        </div>
      </aside>

      <Modal
        open={confirmOpen}
        title={submitting ? "Processing order" : "Confirm Sale?"}
        onClose={() => !submitting && setConfirmOpen(false)}
      >
        {submitting ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <Spinner className="h-8 w-8 text-teal-700" />
            <p className="text-base font-semibold text-slate-900">Processing order...</p>
            <p className="text-sm text-slate-500">Please wait. Do not click again.</p>
          </div>
        ) : (
          <>
            <p className="mb-4 text-2xl font-bold text-slate-900">{formatMoney(total)}</p>
            <p className="mb-3 text-sm font-medium text-slate-700">Payment</p>
            <div className="mb-2 space-y-2">
              {(["cash", "card"] as PaymentMethod[]).map((method) => (
                <label key={method} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === method}
                    onChange={() => setPaymentMethod(method)}
                  />
                  <span className="font-medium capitalize">{method}</span>
                </label>
              ))}
            </div>
            <ConfirmBar
              onCancel={() => setConfirmOpen(false)}
              confirmLabel="Confirm Sale"
              onConfirm={confirmSale}
            />
          </>
        )}
      </Modal>
    </div>
  );
}

function CategoryChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-4 py-2 text-sm font-semibold",
        active ? "bg-teal-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
      )}
    >
      {children}
    </button>
  );
}
