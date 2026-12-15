import "server-only";

import { z } from "zod";
import { buildRoyalMailImportOrder, type RoyalMailOrderSource } from "@/lib/royalMail";
import { getRoyalMailServerEnv, isRoyalMailAutoImportEnabled } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { createRoyalMailApi } from "@/services/royalMailApi.service";

const importClaimSchema = z.object({ order_id: z.string().uuid(), claim_token: z.string().uuid() });
const addressSchema = z.object({
  addressLine1: z.string(), addressLine2: z.string(), town: z.string(),
  county: z.string(), postcode: z.string(), country: z.string(),
});
const paidOrderSchema = z.object({
  id: z.string().uuid(), reference: z.string(), payment_status: z.literal("paid"),
  fulfilment_status: z.string(), created_at: z.string(),
  customer: z.object({ firstName: z.string(), lastName: z.string(), email: z.string(), telephone: z.string() }),
  delivery_address: addressSchema, billing_address: addressSchema,
  subtotal_pence: z.number().int().nonnegative(), delivery_pence: z.number().int().nonnegative(),
  discount_pence: z.number().int().nonnegative(), total_pence: z.number().int().nonnegative(),
});

export type RoyalMailImport = {
  status: "pending" | "processing" | "retry" | "imported" | "failed";
  externalOrderId: number | null;
  attemptCount: number;
  lastError: string;
};

export async function getRoyalMailImport(orderId: string): Promise<RoyalMailImport | null> {
  const { data, error } = await getSupabaseAdmin().from("royal_mail_order_imports")
    .select("status,external_order_id,attempt_count,last_error").eq("order_id", orderId).maybeSingle();
  if (error?.code === "42P01" || error?.code === "PGRST205") return null;
  if (error) throw new Error("Unable to load the Click & Drop import state.");
  if (!data) return null;
  return {
    status: data.status as RoyalMailImport["status"], externalOrderId: data.external_order_id,
    attemptCount: data.attempt_count, lastError: data.last_error,
  };
}

export async function retryRoyalMailImport(orderId: string) {
  const { data, error } = await getSupabaseAdmin().rpc("retry_royal_mail_order_import", { p_order_id: orderId });
  if (error || data !== true) throw new Error("This Click & Drop import cannot be retried.");
}

type ImportApi = ReturnType<typeof createRoyalMailApi>;

/** Lookup before POST makes retries safe after a Royal Mail success / local timeout. */
export async function importRoyalMailOrder(api: Pick<ImportApi, "findOrder" | "createOrder">, order: RoyalMailOrderSource) {
  const existing = await api.findOrder(order.reference);
  return existing ?? api.createOrder(order.reference, buildRoyalMailImportOrder(order));
}

export async function processRoyalMailImports({ limit = 5 }: { limit?: number } = {}) {
  if (!isRoyalMailAutoImportEnabled()) return { claimed: 0, imported: 0, deferred: 0 };
  const { apiKey } = getRoyalMailServerEnv();
  const db = getSupabaseAdmin();
  const api = createRoyalMailApi(apiKey);
  const { data, error } = await db.rpc("claim_royal_mail_order_imports", { p_limit: limit });
  if (error || !Array.isArray(data)) throw new Error("Unable to claim Click & Drop imports.");
  const claims = data.map((item) => importClaimSchema.parse(item));
  let imported = 0;
  let deferred = 0;
  for (const claim of claims) {
    let permanent = false;
    try {
      const { data: rawOrder, error: orderError } = await db.from("orders")
        .select("id,reference,payment_status,fulfilment_status,created_at,customer,delivery_address,billing_address,subtotal_pence,delivery_pence,discount_pence,total_pence")
        .eq("id", claim.order_id).single();
      if (orderError) throw new Error("Unable to load the paid order.");
      const parsed = paidOrderSchema.safeParse(rawOrder);
      if (!parsed.success || ["cancelled", "dispatched"].includes(parsed.data.fulfilment_status)) {
        permanent = true;
        throw new Error("Order is no longer eligible for import.");
      }
      const order = parsed.data;
      const source: RoyalMailOrderSource = {
        reference: order.reference, createdAt: order.created_at,
        customer: { ...order.customer, deliveryAddress: order.delivery_address, billingAddress: order.billing_address },
        subtotalPence: order.subtotal_pence, discountPence: order.discount_pence,
        deliveryPence: order.delivery_pence, totalPence: order.total_pence,
      };
      let result;
      try {
        result = await importRoyalMailOrder(api, source);
      } catch (importError) {
        if (importError instanceof Error && /delivery address|billing address|UK delivery|UK billing|order reference|totals do not reconcile/i.test(importError.message)) permanent = true;
        throw importError;
      }
      const { data: completed, error: completeError } = await db.rpc("complete_royal_mail_order_import", {
        p_order_id: claim.order_id, p_claim_token: claim.claim_token, p_external_order_id: result.orderIdentifier,
      });
      if (completeError || completed !== true) throw new Error("Click & Drop accepted the order, but its status could not be saved.");
      imported++;
    } catch {
      const { error: failError } = await db.rpc("fail_royal_mail_order_import", {
        p_order_id: claim.order_id, p_claim_token: claim.claim_token,
        p_error: permanent ? "Order details need review before Click & Drop import." : "Click & Drop import needs another attempt.",
        p_permanent: permanent,
      });
      if (failError) console.error("Unable to record Click & Drop import failure.");
      deferred++;
    }
  }
  return { claimed: claims.length, imported, deferred };
}
