import type { Metadata } from "next";
import { AdminPricesManager } from "@/components/admin/AdminPricesManager";
import { requireOwner } from "@/services/adminAuth.service";
import { getPricingEditor } from "@/services/pricing.service";

export const metadata: Metadata = { title: "Prices", robots: { index: false, follow: false } };

export default async function AdminPricesPage() {
  await requireOwner();
  const editor = await getPricingEditor();
  return <div className="admin-page-enter mx-auto w-full max-w-[1280px] p-4 md:p-6"><h1 className="text-2xl font-bold">Prices</h1><p className="mt-1 text-sm text-slate-600">Manage plate base prices and shared add-ons.</p><AdminPricesManager {...editor} /></div>;
}
