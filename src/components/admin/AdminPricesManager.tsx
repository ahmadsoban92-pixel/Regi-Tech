"use client";

import { useActionState } from "react";
import { publishPriceDraftAction, savePriceDraftAction } from "@/app/admin/(portal)/prices/actions";
import { initialAdminActionState } from "@/lib/adminActionState";
import { PRICE_FIELDS } from "@/lib/pricingCatalog";

type Props = { revision: number; updatedAt: string; active: Record<string, number>; draft: Record<string, number> | null; history: Array<{ revision: number; actor_id: string | null; published_at: string }> };

export function AdminPricesManager({ revision, updatedAt, active, draft, history }: Props) {
  const [saveState, saveAction, saving] = useActionState(savePriceDraftAction, initialAdminActionState);
  const [publishState, publishAction, publishing] = useActionState(publishPriceDraftAction, initialAdminActionState);
  const values = draft ?? active;
  return (
    <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <form action={saveAction} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <input name="revision" type="hidden" value={revision} />
        <input name="updatedAt" type="hidden" value={updatedAt} />
        <h2 className="text-lg font-semibold">{draft ? "Price draft" : "Create a price draft"}</h2>
        <p className="mt-1 text-sm text-slate-600">Prices are in pounds. Saving a draft does not change customer prices.</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {PRICE_FIELDS.map((field) => <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm" key={field.key}><span>{field.label}</span><span className="flex shrink-0 items-center gap-1">£<input aria-label={`${field.label} price in pounds`} className="w-20 rounded border border-slate-300 px-2 py-1 text-right" defaultValue={((values[field.key] ?? 0) / 100).toFixed(2)} key={`${revision}:${draft ? "draft" : "active"}:${field.key}`} min="0" name={field.key} required step="0.01" type="number" /></span></label>)}
        </div>
        <button className="admin-primary-action mt-5 rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[#111] disabled:opacity-60" disabled={saving} type="submit">{saving ? "Saving…" : "Save draft"}</button>
        {saveState.message ? <p aria-live="polite" className={`mt-3 text-sm ${saveState.success ? "text-green-700" : "text-red-700"}`}>{saveState.message}</p> : null}
      </form>
      <div className="space-y-5">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-semibold">Review and publish</h2><p className="mt-2 text-sm">Published revision {revision}. A new revision changes customer prices; completed orders keep their recorded totals.</p>
          {draft ? <><ul className="mt-4 space-y-2 text-sm">{PRICE_FIELDS.filter((field) => draft[field.key] !== active[field.key]).map((field) => <li className="flex justify-between gap-3" key={field.key}><span>{field.label}</span><strong>£{(active[field.key] / 100).toFixed(2)} → £{(draft[field.key] / 100).toFixed(2)}</strong></li>)}</ul><form action={publishAction} className="mt-5"><input name="revision" type="hidden" value={revision} /><input name="updatedAt" type="hidden" value={updatedAt} /><button className="admin-primary-action rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[#111]" disabled={publishing} type="submit">{publishing ? "Publishing…" : "Publish all draft prices"}</button></form></> : <p className="mt-4 text-sm text-slate-600">Save a draft to review changes here.</p>}
          {publishState.message ? <p aria-live="polite" className={`mt-3 text-sm ${publishState.success ? "text-green-700" : "text-red-700"}`}>{publishState.message}</p> : null}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold">Recent publications</h2><ul className="mt-3 space-y-2 text-sm text-slate-600">{history.map((entry) => <li key={entry.revision}>Revision {entry.revision} · {new Date(entry.published_at).toLocaleString("en-GB")}</li>)}</ul></section>
      </div>
    </div>
  );
}
