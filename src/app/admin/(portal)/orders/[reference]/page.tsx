import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { notFound } from "next/navigation";
import adminContent from "@/content/admin.json";
import { AdminOrderDetail } from "@/components/admin/AdminOrderDetail";
import { adminRepository } from "@/services/admin.service";
import { getRoyalMailShipment } from "@/services/royalMailShipment.service";
import { getRoyalMailImport } from "@/services/royalMailImport.service";

type AdminOrderPageProps = { params: Promise<{ reference: string }> };

export async function generateMetadata({ params }: AdminOrderPageProps): Promise<Metadata> {
  const { reference } = await params;
  return { title: `Order ${reference}` };
}

export default async function AdminOrderPage({ params }: AdminOrderPageProps) {
  const { reference } = await params;
  const order = await adminRepository.getOrder(reference);
  if (!order) notFound();
  const [shipment, importState] = await Promise.all([getRoyalMailShipment(order.id), getRoyalMailImport(order.id)]);
  return (
    <div className="admin-page-enter mx-auto w-full max-w-[1280px] p-4 md:p-6">
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-[#2b2d31]/55"><Link className="admin-text-link" href="/admin/orders">{adminContent.navigation.orders}</Link><ChevronRight aria-hidden size={13} /><span className="font-['Source_Code_Pro'] text-[#111]">{order.reference}</span></nav>
      <AdminOrderDetail order={order} shipment={shipment} importState={importState} royalMailConfigured={Boolean(process.env.ROYAL_MAIL_CLICK_DROP_API_KEY?.trim())} royalMailImportEnabled={process.env.ROYAL_MAIL_AUTO_IMPORT_ENABLED === "true"} />
    </div>
  );
}
