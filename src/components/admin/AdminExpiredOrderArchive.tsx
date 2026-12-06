"use client";

import { useActionState } from "react";
import { setExpiredOrderArchiveAction } from "@/app/admin/actions";
import { initialAdminActionState } from "@/lib/adminActionState";

export function AdminExpiredOrderArchive({ archived, reference }: { archived: boolean; reference: string }) {
  const [state, action, pending] = useActionState(setExpiredOrderArchiveAction, initialAdminActionState);
  return <section className="admin-card rounded-lg border border-[#e5e7eb] bg-white p-5">
    <h2 className="font-semibold">Expired order</h2>
    <p className="mt-2 text-xs text-[#2b2d31]/65">Archiving removes this order from the active list and keeps its details and payment history.</p>
    <form action={action} className="mt-4">
      <input name="reference" type="hidden" value={reference} />
      <input name="archived" type="hidden" value={archived ? "false" : "true"} />
      <button className="admin-secondary-action rounded-md border border-[#d6d8dc] px-3 py-2 text-xs font-semibold disabled:opacity-60" disabled={pending} type="submit">{pending ? "Saving…" : archived ? "Restore to active orders" : "Archive expired order"}</button>
    </form>
    {state.message ? <p aria-live="polite" className={`mt-2 text-xs ${state.success ? "text-emerald-700" : "text-red-600"}`}>{state.message}</p> : null}
  </section>;
}
