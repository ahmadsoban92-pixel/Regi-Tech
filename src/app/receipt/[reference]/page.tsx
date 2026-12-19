import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintReceiptButton } from "@/components/receipt/PrintReceiptButton";
import { PlatePreview } from "@/components/order/PlatePreview";
import { loadPrintableReceipt } from "@/services/printableReceipt.service";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = { title: "Print Order Receipt", robots: { index: false, follow: false } };

function money(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

function placedAt(value: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" }).format(new Date(value));
}

export default async function PrintableReceiptPage({ params, searchParams }: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ reference }, { token }] = await Promise.all([params, searchParams]);
  const receipt = await loadPrintableReceipt(reference, token || "");
  if (!receipt) notFound();
  const name = `${receipt.customer.firstName} ${receipt.customer.lastName}`.trim();
  return (
    <main className="min-h-screen bg-[#f3f4f6] px-3 py-6 text-[#111827] sm:px-6 sm:py-10">
      <style>{`
        @media print {
          @page { size: A4; margin: 0; }
          html, body, main { background:#fff !important; color:#111 !important; print-color-adjust:exact; -webkit-print-color-adjust:exact; }
          main { min-height:0 !important; padding:8mm !important; }
          .receipt-sheet { width:100% !important; max-width:none !important; overflow:visible !important; border:0 !important; border-radius:0 !important; box-shadow:none !important; }
          .receipt-sheet > header { padding:4mm 6mm !important; }
          .receipt-sheet > header img { width:48mm !important; }
          .receipt-content { padding:5mm 6mm !important; }
          .receipt-content > * { margin-block:0 !important; }
          .receipt-content > * + * { margin-top:4mm !important; }
          .receipt-title { font-size:20px !important; margin-top:1mm !important; }
          .receipt-customer { padding-top:3mm !important; }
          .receipt-items > * { margin-block:0 !important; }
          .receipt-items > * + * { margin-top:3mm !important; }
          .receipt-item { break-inside:avoid; }
          .receipt-item-grid { padding:3mm !important; gap:3mm !important; grid-template-columns:35mm minmax(0,1fr) !important; }
          .receipt-item-preview { min-height:0 !important; padding:2mm !important; }
          .receipt-item-details { margin-top:2mm !important; }
          .receipt-item-details > * { margin-block:0 !important; }
          .receipt-item-price { padding:2mm 3mm !important; }
          .receipt-item-price > div { padding-top:1mm !important; padding-bottom:1mm !important; }
          .receipt-totals { padding-top:3mm !important; }
          .receipt-totals > * { margin-block:0 !important; }
          .receipt-totals > * + * { margin-top:1mm !important; }
          .receipt-actions, .receipt-footer { display:none !important; }
        }
      `}</style>
      <div className="receipt-actions mx-auto mb-5 flex max-w-[820px] items-center justify-between gap-4">
        <span className="text-sm text-[#4b5563]">A private copy of your paid order</span>
        <PrintReceiptButton />
      </div>
      <article className="receipt-sheet mx-auto max-w-[820px] overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-lg">
        <header className="border-b-[5px] border-[#ffd600] bg-[#111] px-6 py-5 sm:px-9">
          {/* The logo asset is served by the same site as this private receipt. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Regi Tech" className="h-auto w-[260px] max-w-full" src="/assets/regitech/logo.png" />
        </header>
        <div className="receipt-content space-y-8 p-6 sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6b7280]">Payment receipt</p><h1 className="receipt-title mt-2 text-3xl font-bold">Order confirmed</h1><p className="mt-2 text-sm text-[#4b5563]">Placed {placedAt(receipt.createdAt)}</p></div>
            <div className="rounded-md bg-[#fff8d1] px-4 py-3 text-right"><p className="text-xs uppercase tracking-wide text-[#6b7280]">Order reference</p><p className="font-mono text-lg font-bold">{receipt.reference}</p></div>
          </div>
          <div className="receipt-customer border-t border-[#e5e7eb] pt-6 text-sm"><p className="font-semibold">Customer</p><p>{name}</p><p>{receipt.customer.email}</p></div>
          <section aria-label="Ordered plates" className="receipt-items space-y-6">
            {receipt.items.map((item, index) => <div className="receipt-item rounded-lg border border-[#e5e7eb]" key={`${index}-${item.registration}`}>
              <div className="receipt-item-grid grid gap-5 p-5 sm:grid-cols-[190px_minmax(0,1fr)]">
                {item.config ? <div className="receipt-item-preview grid min-h-36 place-items-center rounded-md bg-[#2b2d31] p-3"><PlatePreview compact config={item.config} /></div> : null}
                <div><p className="text-xs font-semibold uppercase tracking-wide text-[#6b7280]">Plate {index + 1} · Quantity {item.quantity}</p><h2 className="mt-1 text-lg font-bold">{item.productName}</h2><p className="mt-1 font-mono text-lg font-semibold">{item.registration}</p><ul className="receipt-item-details mt-3 space-y-1 text-sm text-[#374151]">{item.details.map((detail) => <li key={detail}>{detail}</li>)}</ul></div>
              </div>
              <div className="receipt-item-price border-t border-[#e5e7eb] bg-[#f9fafb] p-5 text-sm">
                {item.priceBreakdown.map((line, lineIndex) => <div className="flex justify-between gap-5 py-1" key={`${line.label}-${lineIndex}`}><span>{line.label}</span><span>{money(line.amountPence)}</span></div>)}
                <div className="mt-2 flex justify-between gap-5 border-t border-[#d1d5db] pt-3 font-semibold"><span>{item.quantity > 1 ? `${item.quantity} × ${money(item.unitTotalPence)}` : "Item total"}</span><span>{money(item.lineTotalPence)}</span></div>
              </div>
            </div>)}
          </section>
          <dl className="receipt-totals ml-auto max-w-sm space-y-2 border-t-2 border-[#111] pt-4 text-sm">
            <div className="flex justify-between gap-5"><dt>Subtotal</dt><dd>{money(receipt.subtotalPence)}</dd></div>
            {receipt.discountPence > 0 ? <div className="flex justify-between gap-5"><dt>Discount</dt><dd>-{money(receipt.discountPence)}</dd></div> : null}
            <div className="flex justify-between gap-5"><dt>Delivery</dt><dd>{receipt.deliveryPence ? money(receipt.deliveryPence) : "Free"}</dd></div>
            <div className="flex justify-between gap-5 border-t border-[#d1d5db] pt-3 text-lg font-bold"><dt>Total paid</dt><dd>{money(receipt.totalPence)}</dd></div>
          </dl>
          <footer className="receipt-footer border-t border-[#e5e7eb] pt-5 text-xs leading-5 text-[#4b5563]">Regi Tech Motorcycle Plates · Operated by License Plate Workshop Ltd<br />Questions? Email info@regitech.co.uk and include your order reference.</footer>
        </div>
      </article>
    </main>
  );
}
