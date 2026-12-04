import "server-only";
import { createHmac } from "node:crypto";
import { getRateLimitEnv } from "@/lib/env";
import { getStripeClient } from "@/lib/stripeClient";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export function normalizeCustomerEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function getOrCreateStripeCustomer(email: string) {
  const normalized = normalizeCustomerEmail(email);
  const db = getSupabaseAdmin();
  const { data: existing, error } = await db.from("stripe_customers").select("stripe_customer_id").eq("normalized_email", normalized).maybeSingle();
  if (error) throw new Error("Unable to load customer payment details.");
  if (existing?.stripe_customer_id) return existing.stripe_customer_id as string;
  const { error: insertError } = await db.from("stripe_customers").upsert({ normalized_email: normalized }, { onConflict: "normalized_email", ignoreDuplicates: true });
  if (insertError) throw new Error("Unable to prepare customer payment details.");
  const digest = createHmac("sha256", getRateLimitEnv().rateLimitHmacKey).update(normalized).digest("hex");
  const customer = await getStripeClient().customers.create({ email: normalized }, { idempotencyKey: `regitech-customer-${digest}` });
  const { data: claimed, error: claimError } = await db.from("stripe_customers")
    .update({ stripe_customer_id: customer.id }).eq("normalized_email", normalized).is("stripe_customer_id", null)
    .select("stripe_customer_id").maybeSingle();
  if (claimError) throw new Error("Unable to save customer payment details.");
  if (claimed?.stripe_customer_id) return claimed.stripe_customer_id as string;
  const { data: winner, error: winnerError } = await db.from("stripe_customers").select("stripe_customer_id").eq("normalized_email", normalized).single();
  if (winnerError || !winner?.stripe_customer_id) throw new Error("Unable to resolve customer payment details.");
  return winner.stripe_customer_id as string;
}
