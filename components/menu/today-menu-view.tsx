import { formatMoney, relationName } from "@/lib/utils/format";
import type { ProductWithCategory } from "@/types/database";

export function TodayMenuView({
  products,
  menuDate,
}: {
  products: ProductWithCategory[];
  menuDate: string;
}) {
  const grouped = new Map<string, ProductWithCategory[]>();
  for (const product of products) {
    const category = relationName(product.categories);
    const list = grouped.get(category) ?? [];
    list.push(product);
    grouped.set(category, list);
  }

  if (!products.length) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center text-slate-500">
        Today&apos;s menu has not been set yet. Ask an admin to choose today&apos;s items.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600">
        Serving today ({menuDate}) — {products.length} items.
      </p>
      {[...grouped.entries()].map(([category, items]) => (
        <section key={category} className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-3 font-semibold text-slate-900">{category}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((product) => {
              const stock = Number(product.stock);
              const out = stock <= 0;
              const low = !out && stock <= product.low_stock_threshold;
              return (
                <li key={product.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="font-semibold text-slate-900">{product.name}</div>
                  <div className="mt-1 font-medium text-teal-800">{formatMoney(product.price)}</div>
                  <div className="mt-2 text-sm">
                    {out ? (
                      <span className="text-red-600">OUT OF STOCK</span>
                    ) : low ? (
                      <span className="text-amber-700">Low Stock: {stock}</span>
                    ) : (
                      <span className="text-slate-500">Stock: {stock}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
