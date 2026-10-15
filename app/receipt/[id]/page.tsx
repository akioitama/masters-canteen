import { notFound, redirect } from "next/navigation";
import { ReceiptPageClient } from "@/components/receipt/receipt-page-client";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { relationName } from "@/lib/utils/format";
import type { SaleDetail } from "@/types/database";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireUser();
  const { id } = await params;
  const supabase = await createClient();

  const { data: sale } = await supabase
    .from("sales")
    .select(
      "id, cashier_id, counter_id, subtotal, discount, total, payment_method, created_at, profiles(name, email), sale_items(id, sale_id, product_id, product_name, quantity, unit_price, total_price)"
    )
    .eq("id", Number(id))
    .single();

  if (!sale) notFound();

  if (session.profile.role !== "admin" && sale.cashier_id !== session.id) {
    redirect("/pos");
  }

  const detail = sale as SaleDetail;
  const fromProfile = relationName(detail.profiles);
  const cashierName = fromProfile === "—" ? session.profile.name : fromProfile;

  return <ReceiptPageClient sale={detail} cashierName={cashierName} />;
}
