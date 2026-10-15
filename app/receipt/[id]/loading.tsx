import { Spinner } from "@/components/ui";

export default function ReceiptLoading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100">
      <Spinner className="h-8 w-8 text-teal-700" />
      <p className="font-semibold text-slate-800">Loading receipt...</p>
    </div>
  );
}
