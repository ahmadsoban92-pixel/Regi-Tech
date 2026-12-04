import type { Metadata } from "next";
import { AdminPromotionsManager } from "@/components/admin/AdminPromotionsManager";
import { requireOwner } from "@/services/adminAuth.service";
import { getPromotionsEditor } from "@/services/adminPromotions.service";

export const metadata: Metadata = { title: "Promotions", robots: { index: false, follow: false } };

export default async function AdminPromotionsPage() {
  await requireOwner();
  const data = await getPromotionsEditor();
  return <div className="admin-page-enter mx-auto w-full max-w-[1280px] p-4 md:p-6"><h1 className="text-2xl font-bold">Promotions</h1><p className="mt-1 text-sm text-slate-600">Manage codes and the homepage offer.</p><AdminPromotionsManager {...data} /></div>;
}
