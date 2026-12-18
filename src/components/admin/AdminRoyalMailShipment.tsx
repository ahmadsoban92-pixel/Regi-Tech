"use client";

import { useActionState } from "react";
import { dispatchRoyalMailAction, recoverRoyalMailAction, retryRoyalMailImportAction } from "@/app/admin/actions";
import { initialAdminActionState } from "@/lib/adminActionState";
import type { RoyalMailShipment } from "@/lib/royalMailWorkflow";
import type { RoyalMailImport } from "@/services/royalMailImport.service";

function Feedback({ success, message }: { success: boolean; message: string }) {
  return message ? <p aria-live="polite" className={`mt-3 text-xs ${success ? "text-emerald-700" : "text-red-600"}`}>{message}</p> : null;
}

export function AdminRoyalMailShipment({ reference, shipment, importState, configured, enabled, paid }: {
  reference: string; shipment: RoyalMailShipment | null; importState: RoyalMailImport | null; configured: boolean; enabled: boolean; paid: boolean;
}) {
  const [recoverState, recoverAction, recoverPending] = useActionState(recoverRoyalMailAction, initialAdminActionState);
  const [dispatchState, dispatchAction, dispatchPending] = useActionState(dispatchRoyalMailAction, initialAdminActionState);
  const [retryState, retryAction, retryPending] = useActionState(retryRoyalMailImportAction, initialAdminActionState);
  if (!shipment) return (
    <section className="admin-card rounded-lg border border-[#e5e7eb] bg-white p-5">
      <h2 className="font-semibold">Royal Mail Click &amp; Drop</h2>
      {!configured ? <p className="mt-3 text-xs text-amber-700">Click &amp; Drop is not configured on this server. Arrange shipping manually.</p> : !enabled ? <p className="mt-3 text-xs text-amber-700">Automatic Click &amp; Drop import is paused. Arrange shipping manually until it is enabled.</p> :
        importState?.status === "imported" ? <div className="mt-3 space-y-2 text-xs">
          <p className="font-semibold text-emerald-700">Order imported into Click &amp; Drop{importState.externalOrderId ? ` (#${importState.externalOrderId})` : ""}.</p>
          <p>In Click &amp; Drop, check the packed weight and size, choose the postage service, generate and print the label, then manifest the order.</p>
          <p>When the label gives you a tracking number, save it below to email the customer. Mark the order Dispatched after handing the parcel to Royal Mail.</p>
          <p>If this order is cancelled, also remove or cancel its Click &amp; Drop order.</p>
        </div> : importState?.status === "failed" ? <div className="mt-3 space-y-3 text-xs"><p className="text-red-700">Automatic import needs attention: {importState.lastError} Check this reference in Click &amp; Drop before retrying to avoid duplicates.</p><form action={retryAction}><input name="reference" type="hidden" value={reference} /><button className="admin-primary-action rounded-md border border-[#d1d5db] px-3 py-2 font-semibold disabled:opacity-60" disabled={retryPending} type="submit">{retryPending ? "Retrying…" : "Retry import"}</button><Feedback {...retryState} /></form></div> :
          importState ? <p className="mt-3 text-xs text-[#2b2d31]/65">{importState.status === "processing" ? "Sending the paid order to Click & Drop…" : "Waiting to import the paid order into Click & Drop. It will retry automatically if needed."}</p> :
          <p className="mt-3 text-xs text-[#2b2d31]/65">{paid ? "This earlier paid order was not imported automatically. Check Click & Drop by order reference before creating it manually." : "The order will be imported after payment is confirmed. No postage will be booked automatically."}</p>}
    </section>
  );
  return (
    <section className="admin-card rounded-lg border border-[#e5e7eb] bg-white p-5">
      <h2 className="font-semibold">Royal Mail shipping</h2>
      {!configured ? <p className="mt-3 text-xs text-amber-700">Click &amp; Drop is not configured on this server yet. Manual carrier and tracking remain available.</p> : null}
      {shipment ? <div className="mt-3 space-y-2 text-xs">
        <p><span className="font-semibold">Status:</span> {shipment.status === "reserved" ? "Booking needs checking" : shipment.status === "booked" ? "Label ready" : "Dispatched"}</p>
        <p><span className="font-semibold">Service:</span> {shipment.serviceCode === "TRS48" ? "Tracked 48 LBT" : "Tracked 48"}</p>
        <p><span className="font-semibold">Packed parcel:</span> {shipment.weightGrams} g · {shipment.lengthMm} × {shipment.widthMm} × {shipment.depthMm} mm</p>
        {shipment.trackingNumber ? <p><span className="font-semibold">Tracking:</span> {shipment.trackingNumber}</p> : null}
      </div> : null}

      {shipment?.status === "reserved" && configured ? <form action={recoverAction} className="mt-4"><input name="reference" type="hidden" value={reference} /><p className="mb-3 text-xs text-amber-700">Check this order reference in Click &amp; Drop. Recovery looks up the existing booking and never creates a second one.</p><button className="admin-primary-action rounded-md border border-[#d1d5db] px-3 py-2 text-xs font-semibold disabled:opacity-60" disabled={recoverPending} type="submit">{recoverPending ? "Checking…" : "Recover booking"}</button><Feedback {...recoverState} /></form> : null}

      {shipment && shipment.status !== "reserved" ? <div className="mt-4 space-y-3">
        <a className="admin-primary-action inline-block rounded-md bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[#111]" href={`/api/v1/admin/orders/${encodeURIComponent(reference)}/royal-mail-label`}>Download label PDF</a>
        {shipment.status === "booked" && configured ? <form action={dispatchAction} onSubmit={(event) => { if (!window.confirm("Has this parcel actually been handed to Royal Mail?")) event.preventDefault(); }}><input name="reference" type="hidden" value={reference} /><button className="admin-primary-action rounded-md border border-[#d1d5db] px-3 py-2 text-xs font-semibold disabled:opacity-60" disabled={dispatchPending || !shipment.trackingNumber} type="submit">{dispatchPending ? "Updating…" : "Mark handed to Royal Mail"}</button>{!shipment.trackingNumber ? <p className="mt-2 text-xs text-amber-700">Tracking is not available yet. Check Click &amp; Drop before dispatch.</p> : null}<Feedback {...dispatchState} /></form> : null}
      </div> : null}
    </section>
  );
}
