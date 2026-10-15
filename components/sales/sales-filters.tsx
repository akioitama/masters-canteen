"use client";

import { useRouter } from "next/navigation";
import { Button, Input, Select } from "@/components/ui";

export function SalesFilters({
  date,
  payment,
  basePath,
}: {
  date: string;
  payment: string;
  basePath: string;
}) {
  const router = useRouter();

  function apply(formData: FormData) {
    const params = new URLSearchParams();
    const nextDate = String(formData.get("date") ?? "");
    const nextPayment = String(formData.get("payment") ?? "");
    if (nextDate) params.set("date", nextDate);
    if (nextPayment) params.set("payment", nextPayment);
    const query = params.toString();
    router.push(query ? `${basePath}?${query}` : basePath);
  }

  return (
    <form action={apply} className="mb-6 flex flex-wrap items-end gap-3">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="date">
          Date
        </label>
        <Input id="date" name="date" type="date" defaultValue={date} className="w-44" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="payment">
          Payment
        </label>
        <Select id="payment" name="payment" defaultValue={payment} className="w-40">
          <option value="">All</option>
          <option value="cash">Cash</option>
          <option value="card">Card</option>
        </Select>
      </div>
      <Button type="submit" variant="secondary">
        Filter
      </Button>
    </form>
  );
}
