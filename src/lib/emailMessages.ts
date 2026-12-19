import { createHash } from "node:crypto";
import type { PlateConfiguration } from "@/types/order";

const SUPPORT_EMAIL = "info@regitech.co.uk";
const DEFAULT_SITE_URL = "https://regitech.co.uk";

export type EmailMessage = {
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  messageId: string;
};

export type OrderEmailInput = {
  reference: string;
  customer: { firstName: string; lastName: string; email: string };
  items: Array<{
    productName: string;
    registration: string;
    quantity: number;
    unitTotalPence: number;
    lineTotalPence: number;
    useType: string;
    details: string[];
    priceBreakdown: Array<{ label: string; amountPence: number }>;
    config?: PlateConfiguration;
  }>;
  subtotalPence: number;
  deliveryPence: number;
  discountPence: number;
  totalPence: number;
  createdAt: string;
  siteUrl?: string;
  receiptToken?: string;
};

export type DispatchEmailInput = {
  reference: string;
  customer: { firstName: string; lastName: string; email: string };
  carrier: string;
  trackingReference: string;
  dispatchedAt: string;
  siteUrl?: string;
};

export type TrackingEmailInput = Omit<DispatchEmailInput, "dispatchedAt">;

function royalMailTrackingUrl(carrier: string, reference: string): string | null {
  if (!/^royal mail$/i.test(carrier.trim())) return null;
  const trackingNumber = reference.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{9}GB$/.test(trackingNumber)) return null;
  return `https://www.royalmail.com/portal/rm/track?trackNumber=${encodeURIComponent(trackingNumber)}`;
}

export type ContactEmailInput = {
  id: string;
  name: string;
  email: string;
  orderReference: string;
  message: string;
  createdAt: string;
  siteUrl?: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[character]!);
}

function money(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" }).format(date);
}

function publicUrl(value?: string) {
  try {
    const url = new URL(value || DEFAULT_SITE_URL);
    return url.protocol === "https:" ? url.origin : DEFAULT_SITE_URL;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

function htmlLayout(title: string, preheader: string, content: string, siteUrl?: string) {
  const home = escapeHtml(publicUrl(siteUrl));
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:#f3f4f6;color:#111827;font-family:Arial,sans-serif">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f6"><tr><td align="center" style="padding:24px 12px">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden">
      <tr><td style="background:#111111;padding:20px 28px"><img src="${home}/assets/regitech/logo.png" alt="Regi Tech" width="260" style="display:block;width:260px;max-width:100%;height:auto;border:0;color:#ffd600;font-size:22px;font-weight:700"></td></tr>
      <tr><td style="height:5px;background:#ffd600;font-size:1px;line-height:1px">&nbsp;</td></tr>
      <tr><td style="padding:28px;font-size:15px;line-height:1.6">${content}</td></tr>
      <tr><td style="padding:18px 28px;background:#f9fafb;color:#4b5563;font-size:12px">Regi Tech Motorcycle Plates · <a href="${home}" style="color:#374151">${home}</a><br>Operated by License Plate Workshop Ltd</td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

function orderSummary(input: OrderEmailInput) {
  const itemText = input.items.flatMap((item, index) => [
    `Item ${index + 1}: ${item.quantity} × ${item.productName} — ${item.registration}`,
    ...item.details.map((detail) => `  ${detail}`),
    ...item.priceBreakdown.map((line) => `  ${line.label}: ${money(line.amountPence)}`),
    `  Unit price: ${money(item.unitTotalPence)}`,
    `  Line total: ${money(item.lineTotalPence)}`,
    "",
  ]);
  const itemHtml = input.items.map((item, index) => `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;border:1px solid #e5e7eb;border-radius:8px">
      <tr><td style="padding:16px 18px;background:#f9fafb"><div style="font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:1px">Plate ${index + 1} · Quantity ${item.quantity}</div><div style="font-size:18px;font-weight:700;color:#111827">${escapeHtml(item.productName)}</div><div style="font-size:16px;font-weight:700;letter-spacing:1px;color:#111827">${escapeHtml(item.registration)}</div></td></tr>
      <tr><td style="padding:14px 18px;color:#374151">${item.details.map((detail) => `<div style="padding:2px 0">${escapeHtml(detail)}</div>`).join("")}</td></tr>
      <tr><td style="padding:4px 18px 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="4" style="border-top:1px solid #e5e7eb;color:#4b5563;font-size:13px">${item.priceBreakdown.map((line) => `<tr><td>${escapeHtml(line.label)}</td><td align="right" style="white-space:nowrap">${escapeHtml(money(line.amountPence))}</td></tr>`).join("")}<tr><td style="font-weight:700;color:#111827">${item.quantity > 1 ? `${item.quantity} × ${escapeHtml(money(item.unitTotalPence))}` : "Item total"}</td><td align="right" style="font-weight:700;color:#111827;white-space:nowrap">${escapeHtml(money(item.lineTotalPence))}</td></tr></table></td></tr>
    </table>`).join("");
  const totalsText = [
    `Subtotal: ${money(input.subtotalPence)}`,
    ...(input.discountPence > 0 ? [`Discount: -${money(input.discountPence)}`] : []),
    `Delivery: ${input.deliveryPence ? money(input.deliveryPence) : "Free"}`,
    `Total paid: ${money(input.totalPence)}`,
  ];
  const totalsHtml = [
    `<tr><td>Subtotal</td><td align="right">${escapeHtml(money(input.subtotalPence))}</td></tr>`,
    ...(input.discountPence > 0 ? [`<tr><td>Discount</td><td align="right">-${escapeHtml(money(input.discountPence))}</td></tr>`] : []),
    `<tr><td>Delivery</td><td align="right">${input.deliveryPence ? escapeHtml(money(input.deliveryPence)) : "Free"}</td></tr>`,
    `<tr><td style="padding-top:10px;border-top:2px solid #111;font-size:18px;font-weight:700;color:#111">Total paid</td><td align="right" style="padding-top:10px;border-top:2px solid #111;font-size:18px;font-weight:700;color:#111">${escapeHtml(money(input.totalPence))}</td></tr>`,
  ].join("");
  return { itemText, itemHtml, totalsText, totalsHtml };
}

export function messageIdForDeduplicationKey(key: string) {
  return `<${createHash("sha256").update(key, "utf8").digest("hex")}@regitech.co.uk>`;
}

export function buildOrderConfirmationMessage(input: OrderEmailInput): EmailMessage {
  const name = `${input.customer.firstName} ${input.customer.lastName}`.trim();
  const summary = orderSummary(input);
  const roadLegal = input.items.some((item) => item.useType === "road-legal");
  const receiptUrl = input.receiptToken && /^[a-f0-9]{64}$/.test(input.receiptToken)
    ? `${publicUrl(input.siteUrl)}/receipt/${encodeURIComponent(input.reference)}?token=${input.receiptToken}` : "";
  const reminder = roadLegal ? "Road-legal documents must be approved before dispatch. We will contact you if anything else is needed." : "";
  const subject = `Order confirmed — ${input.reference}`;
  return {
    to: input.customer.email,
    replyTo: SUPPORT_EMAIL,
    subject,
    messageId: messageIdForDeduplicationKey(`order-confirmation:${input.reference}`),
    text: [
      `Hi ${name},`,
      "",
      `Thank you for your order. Your payment has been confirmed for ${input.reference}.`,
      `Placed: ${formatDate(input.createdAt)}`,
      "",
      ...summary.itemText,
      ...summary.totalsText,
      ...(reminder ? ["", reminder] : []),
      ...(receiptUrl ? ["", `View and print your receipt: ${receiptUrl}`] : []),
      "",
      `Questions? Reply to this email or visit ${publicUrl(input.siteUrl)}.`,
    ].join("\n"),
    html: htmlLayout(subject, `Payment confirmed for ${input.reference}`, `
      <h1 style="margin:0 0 8px;font-size:26px;color:#111827">Order confirmed</h1>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Your payment has been confirmed. Here is a copy of the plate specification and prices saved with your order.</p>
      <p style="padding:12px 16px;background:#fff8d1;border-left:4px solid #ffd600"><strong>Order ${escapeHtml(input.reference)}</strong><br><span style="color:#4b5563;font-size:13px">Placed ${escapeHtml(formatDate(input.createdAt))}</span></p>
      ${summary.itemHtml}
      <table role="presentation" width="100%" cellspacing="0" cellpadding="7" style="margin-top:20px;color:#374151">${summary.totalsHtml}</table>
      ${reminder ? `<p style="margin-top:20px;padding:12px;background:#fff7cc;border-left:4px solid #ffd500">${escapeHtml(reminder)}</p>` : ""}
      ${receiptUrl ? `<p style="margin:24px 0"><a href="${escapeHtml(receiptUrl)}" style="display:inline-block;border-radius:6px;background:#ffd600;color:#111;padding:12px 20px;text-decoration:none;font-weight:700">View and print receipt</a></p>` : ""}
      <p style="margin-top:20px">Questions? Reply to this email and we will help.</p>`, input.siteUrl),
  };
}

export function buildNewOrderAlertMessage(input: OrderEmailInput): EmailMessage {
  const summary = orderSummary(input);
  const subject = `New paid website order — ${input.reference}`;
  const adminUrl = `${publicUrl(input.siteUrl)}/admin/orders/${encodeURIComponent(input.reference)}`;
  const name = `${input.customer.firstName} ${input.customer.lastName}`.trim();
  return {
    to: SUPPORT_EMAIL,
    replyTo: input.customer.email,
    subject,
    messageId: messageIdForDeduplicationKey(`order-alert:${input.reference}`),
    text: [
      `New paid website order: ${input.reference}`,
      `Customer: ${name} <${input.customer.email}>`,
      `Placed: ${formatDate(input.createdAt)}`,
      "",
      ...summary.itemText,
      ...summary.totalsText,
      "",
      `Open in Admin: ${adminUrl}`,
    ].join("\n"),
    html: htmlLayout(subject, `New paid order ${input.reference}`, `
      <h1 style="margin:0 0 8px;font-size:26px;color:#111827">New paid order</h1>
      <p><strong>${escapeHtml(input.reference)}</strong> · ${escapeHtml(formatDate(input.createdAt))}</p>
      <p>Customer: ${escapeHtml(name)} &lt;${escapeHtml(input.customer.email)}&gt;</p>
      ${summary.itemHtml}
      <table role="presentation" width="100%" cellspacing="0" cellpadding="7" style="margin-top:20px;color:#374151">${summary.totalsHtml}</table>
      <p style="margin:24px 0"><a href="${escapeHtml(adminUrl)}" style="display:inline-block;border-radius:6px;background:#ffd600;color:#111;padding:12px 20px;text-decoration:none;font-weight:700">Review order in Admin</a></p>`, input.siteUrl),
  };
}

export function buildTrackingMessage(input: TrackingEmailInput): EmailMessage {
  const name = `${input.customer.firstName} ${input.customer.lastName}`.trim();
  const subject = `Tracking details for your Regi-Tech order — ${input.reference}`;
  const trackingUrl = royalMailTrackingUrl(input.carrier, input.trackingReference);
  return {
    to: input.customer.email,
    replyTo: SUPPORT_EMAIL,
    subject,
    messageId: messageIdForDeduplicationKey(`tracking-update:${input.reference}`),
    text: [
      `Hi ${name},`,
      "",
      `Tracking details are available for order ${input.reference}.`,
      `Carrier: ${input.carrier || "Delivery service"}`,
      `Tracking reference: ${input.trackingReference}`,
      ...(trackingUrl ? [`Track your delivery: ${trackingUrl}`] : []),
      "Tracking may not show updates until the parcel is accepted and scanned by the carrier.",
      "",
      `Questions? Reply to this email or visit ${publicUrl(input.siteUrl)}.`,
    ].join("\n"),
    html: htmlLayout(subject, `Tracking details for order ${input.reference}`, `
      <h1 style="margin:0 0 16px;font-size:24px">Your tracking details</h1>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Tracking details are available for order <strong>${escapeHtml(input.reference)}</strong>.</p>
      <p><strong>Carrier:</strong> ${escapeHtml(input.carrier || "Delivery service")}<br><strong>Tracking reference:</strong> ${trackingUrl ? `<a href="${escapeHtml(trackingUrl)}" style="color:#1d4ed8;text-decoration:underline">${escapeHtml(input.trackingReference)}</a>` : escapeHtml(input.trackingReference)}</p>
      <p>Tracking may not show updates until the parcel is accepted and scanned by the carrier.</p>
      <p>Questions? Reply to this email and we will help.</p>`, input.siteUrl),
  };
}

export function buildDispatchMessage(input: DispatchEmailInput): EmailMessage {
  const name = `${input.customer.firstName} ${input.customer.lastName}`.trim();
  const subject = `Your Regi-Tech order has been dispatched — ${input.reference}`;
  const trackingUrl = royalMailTrackingUrl(input.carrier, input.trackingReference);
  const labelDate = formatDate(input.dispatchedAt).replace(", ", " at ");
  return {
    to: input.customer.email,
    replyTo: SUPPORT_EMAIL,
    subject,
    messageId: messageIdForDeduplicationKey(`dispatch-confirmation:${input.reference}`),
    text: [
      `Hi ${name},`,
      "",
      `Your order ${input.reference} has been dispatched.`,
      `Carrier: ${input.carrier || "Delivery service"}`,
      `Tracking reference: ${input.trackingReference || "Not provided"}`,
      ...(trackingUrl ? [`Track your delivery: ${trackingUrl}`] : []),
      `Postage label created on ${labelDate}`,
      "",
      "Royal Mail Tracked 48 is normally estimated at 2–3 working days after dispatch.",
      `Questions? Reply to this email or visit ${publicUrl(input.siteUrl)}.`,
    ].join("\n"),
    html: htmlLayout(subject, `Order ${input.reference} is on its way`, `
      <h1 style="margin:0 0 16px;font-size:24px">Your order is on its way</h1>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Your order <strong>${escapeHtml(input.reference)}</strong> has been dispatched.</p>
      <p><strong>Carrier:</strong> ${escapeHtml(input.carrier || "Delivery service")}<br><strong>Tracking reference:</strong> ${trackingUrl ? `<a href="${escapeHtml(trackingUrl)}" style="color:#1d4ed8;text-decoration:underline">${escapeHtml(input.trackingReference)}</a>` : escapeHtml(input.trackingReference || "Not provided")}</p>
      <p style="color:#6b7280;font-size:13px">Postage label created on ${escapeHtml(labelDate)}</p>
      <p>Royal Mail Tracked 48 is normally estimated at 2–3 working days after dispatch.</p>
      <p>Questions? Reply to this email and we will help.</p>`, input.siteUrl),
  };
}

export function buildContactAlertMessage(input: ContactEmailInput): EmailMessage {
  const subject = input.orderReference ? `Website enquiry — ${input.orderReference}` : "New website enquiry";
  return {
    to: SUPPORT_EMAIL,
    replyTo: input.email,
    subject,
    messageId: messageIdForDeduplicationKey(`contact-alert:${input.id}`),
    text: [
      `From: ${input.name} <${input.email}>`,
      ...(input.orderReference ? [`Order reference: ${input.orderReference}`] : []),
      `Received: ${formatDate(input.createdAt)}`,
      "",
      input.message,
    ].join("\n"),
    html: htmlLayout(subject, `New message from ${input.name}`, `
      <h1 style="margin:0 0 16px;font-size:24px">New website enquiry</h1>
      <p><strong>From:</strong> ${escapeHtml(input.name)} &lt;${escapeHtml(input.email)}&gt;</p>
      ${input.orderReference ? `<p><strong>Order reference:</strong> ${escapeHtml(input.orderReference)}</p>` : ""}
      <p style="color:#6b7280;font-size:13px">Received ${escapeHtml(formatDate(input.createdAt))}</p>
      <div style="white-space:pre-wrap;padding:14px;background:#f9fafb;border-left:4px solid #ffd500">${escapeHtml(input.message)}</div>
      <p>Reply to this email to respond directly to the customer.</p>`, input.siteUrl),
  };
}
