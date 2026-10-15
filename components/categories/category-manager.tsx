"use client";

import { useState } from "react";
import { createCategory, deleteCategory } from "@/app/actions/categories";
import { Button, ErrorText, Input, Label, Spinner } from "@/components/ui";
import type { Category } from "@/types/database";

export function CategoryManager({ categories }: { categories: Category[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function onCreate(formData: FormData) {
    setPending(true);
    setError(null);
    const result = await createCategory(formData);
    setPending(false);
    if (!result.ok) setError(result.error);
  }

  async function onDelete(id: string) {
    setDeletingId(id);
    setError(null);
    const result = await deleteCategory(id);
    setDeletingId(null);
    if (!result.ok) setError(result.error);
  }

  return (
    <div className="grid gap-8 md:grid-cols-[20rem_1fr]">
      <form action={onCreate} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900">Add Category</h2>
        <div>
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required placeholder="Drinks" />
        </div>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button type="submit" disabled={pending}>
          {pending ? (
            <>
              <Spinner className="text-white" /> Saving...
            </>
          ) : (
            "Add Category"
          )}
        </Button>
      </form>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((category) => (
              <tr key={category.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium">{category.name}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    className="text-sm font-semibold text-red-600 hover:underline"
                    disabled={deletingId === category.id}
                    onClick={() => onDelete(category.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {categories.length === 0 ? (
              <tr>
                <td colSpan={2} className="px-4 py-8 text-center text-slate-500">
                  No categories yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
