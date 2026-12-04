"use client";

import { useActionState } from "react";
import { createPromotionAction, savePromotionBannerAction, setPromotionActiveAction } from "@/app/admin/(portal)/promotions/actions";
import { initialAdminActionState } from "@/lib/adminActionState";
import type { Promotion } from "@/services/promotions.service";

type Props = { promotions: Promotion[]; banner: { promotion_id: string | null; message: string } | null; usage: Array<{ id: string; timesRedeemed: number | null; stripeActive: boolean | null }> };

function StatusControl({ id, active }: { id: string; active: boolean }) {
  const [state, action, pending] = useActionState(setPromotionActiveAction, initialAdminActionState);
  return <form action={action}><input name="id" type="hidden" value={id} /><input name="active" type="hidden" value={String(!active)} /><button className="rounded border border-slate-300 px-3 py-1 text-xs disabled:opacity-60" disabled={pending} type="submit">{pending ? "Saving…" : active ? "Pause" : "Activate"}</button>{state.message ? <p aria-live="polite" className={`mt-1 text-xs ${state.success ? "text-green-700" : "text-red-700"}`}>{state.message}</p> : null}</form>;
}

export function AdminPromotionsManager({ promotions, banner, usage }: Props) {
  const [createState, createAction, creating] = useActionState(createPromotionAction, initialAdminActionState);
  const [bannerState, bannerAction, savingBanner] = useActionState(savePromotionBannerAction, initialAdminActionState);
  return <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-semibold">Promotion codes</h2><p className="mt-1 text-sm text-slate-600">Create codes inactive, then activate them when the offer is ready. Discount terms cannot be edited after creation.</p>
        <div className="mt-5 overflow-x-auto"><table className="min-w-full text-left text-sm"><thead><tr className="border-b border-slate-200"><th className="p-2">Code</th><th className="p-2">Discount</th><th className="p-2">Eligibility</th><th className="p-2">Used</th><th className="p-2">Status</th><th className="p-2">Action</th></tr></thead><tbody>{promotions.map((promotion) => { const stats = usage.find((item) => item.id === promotion.id); const expired = Boolean(promotion.expires_at && Date.parse(promotion.expires_at) <= Date.now()); return <tr className="border-b border-slate-100" key={promotion.id}><td className="p-2 font-semibold">{promotion.code}</td><td className="p-2">{promotion.kind === "percent" ? `${promotion.value}%` : `£${(promotion.value / 100).toFixed(2)}`}</td><td className="p-2">{promotion.first_time_only ? "First order" : "Any order"}{promotion.once_per_customer ? ", once per email" : ""}</td><td className="p-2">{stats?.timesRedeemed ?? "—"}{promotion.max_redemptions ? ` / ${promotion.max_redemptions}` : ""}</td><td className="p-2">{expired ? "Expired" : stats?.stripeActive === false ? "Paused" : promotion.active ? "Active" : "Paused"}</td><td className="p-2"><StatusControl active={promotion.active} id={promotion.id} /></td></tr>; })}</tbody></table>{promotions.length === 0 ? <p className="py-6 text-sm text-slate-600">No codes yet. WELCOME10 has not been launched.</p> : null}</div>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-semibold">Create a code</h2><form action={createAction} className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm">Code<input className="admin-light-field mt-1" maxLength={64} name="code" placeholder="WELCOME10" required /></label>
        <label className="text-sm">Discount type<select className="admin-light-field mt-1" name="kind"><option value="percent">Percentage</option><option value="fixed">Fixed amount in GBP</option></select></label>
        <label className="text-sm">Value (10 for 10% or 5.00 for £5)<input className="admin-light-field mt-1" name="value" required type="text" /></label>
        <label className="text-sm">Expiry date (ends 23:59 UTC)<input className="admin-light-field mt-1" name="expiry" type="date" /></label>
        <label className="text-sm">Total uses (optional)<input className="admin-light-field mt-1" min="1" name="limit" type="number" /></label>
        <label className="text-sm">Minimum order in GBP (optional)<input className="admin-light-field mt-1" min="0" name="minimum" step="0.01" type="number" /></label>
        <label className="flex items-center gap-2 text-sm"><input className="size-4" name="firstTimeOnly" type="checkbox" />First paid order only (also one use per email)</label>
        <label className="flex items-center gap-2 text-sm"><input className="size-4" name="oncePerCustomer" type="checkbox" />One use per email</label>
        <div className="sm:col-span-2"><button className="admin-primary-action rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[#111] disabled:opacity-60" disabled={creating} type="submit">{creating ? "Creating…" : "Create inactive code"}</button>{createState.message ? <p aria-live="polite" className={`mt-2 text-sm ${createState.success ? "text-green-700" : "text-red-700"}`}>{createState.message}</p> : null}</div>
      </form></section>
    </div>
    <section className="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-semibold">Homepage offer banner</h2><p className="mt-2 text-sm text-slate-600">Only one banner can be shown. It disappears when its code is paused, expired or exhausted.</p><form action={bannerAction} className="mt-4 space-y-4"><label className="block text-sm">Linked code<select className="admin-light-field mt-1" defaultValue={banner?.promotion_id ?? ""} name="promotionId"><option value="">No banner</option>{promotions.map((promotion) => <option key={promotion.id} value={promotion.id}>{promotion.code}</option>)}</select></label><label className="block text-sm">Banner message<textarea className="admin-light-field mt-1 min-h-24" defaultValue={banner?.message ?? ""} maxLength={160} name="message" placeholder="New customer? Use WELCOME10 for 10% off." /></label><button className="admin-primary-action rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[#111] disabled:opacity-60" disabled={savingBanner} type="submit">{savingBanner ? "Saving…" : "Save banner"}</button>{bannerState.message ? <p aria-live="polite" className={`text-sm ${bannerState.success ? "text-green-700" : "text-red-700"}`}>{bannerState.message}</p> : null}</form></section>
  </div>;
}
