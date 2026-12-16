import "server-only";

import { verifyReceiptToken } from "@/lib/receiptAccess";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { emailOutboxRepository } from "@/services/emailOutbox.service";

export async function loadPrintableReceipt(reference: string, token: string) {
  if (!/^RT-\d{8}$/.test(reference) || !/^[a-f0-9]{64}$/.test(token)) return null;
  const { data, error } = await getSupabaseAdmin().from("orders")
    .select("id,reference,payment_status,checkout_access_token_hash")
    .eq("reference", reference).maybeSingle();
  if (error) throw new Error("Unable to load the order receipt.");
  if (!data || data.payment_status !== "paid" || !verifyReceiptToken(reference, data.checkout_access_token_hash, token)) return null;
  return emailOutboxRepository.loadOrder(data.id);
}
