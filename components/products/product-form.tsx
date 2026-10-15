"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createProduct, updateProduct } from "@/app/actions/products";
import { Button, ErrorText, Input, Label, Select, Spinner } from "@/components/ui";
import type { Category, Product } from "@/types/database";

export function ProductForm({
  categories,
  product,
}: {
  categories: Category[];
  product?: Product;
}) {
  const router = useRouter();
  const isEdit = Boolean(product);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(formData: FormData) {
    setPending(true);
    setError(null);
    const result = isEdit && product
      ? await updateProduct(product.id, formData)
      : await createProduct(formData);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push("/products");
    router.refresh();
  }

  return (
    <form action={onSubmit} className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6">
      <div>
        <Label htmlFor="name">Product Name</Label>
        <Input id="name" name="name" required defaultValue={product?.name} />
      </div>
      <div>
        <Label htmlFor="category_id">Category</Label>
        <Select id="category_id" name="category_id" required defaultValue={product?.category_id ?? ""}>
          <option value="">Select category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor="price">Price</Label>
        <Input id="price" name="price" type="number" min="1" step="1" required defaultValue={product?.price ?? ""} />
      </div>
      {!isEdit ? (
        <div>
          <Label htmlFor="stock">Initial Stock</Label>
          <Input id="stock" name="stock" type="number" min="0" step="1" required defaultValue="0" />
        </div>
      ) : null}
      <div>
        <Label htmlFor="low_stock_threshold">Low Stock Threshold</Label>
        <Input
          id="low_stock_threshold"
          name="low_stock_threshold"
          type="number"
          min="0"
          step="1"
          required
          defaultValue={product?.low_stock_threshold ?? 5}
        />
      </div>
      {isEdit ? (
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" name="is_active" defaultChecked={product?.is_active} />
          Active (visible on POS)
        </label>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? (
            <>
              <Spinner className="text-white" /> Saving...
            </>
          ) : isEdit ? (
            "Save Product"
          ) : (
            "Save Product"
          )}
        </Button>
        <Button variant="secondary" type="button" onClick={() => router.push("/products")} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
