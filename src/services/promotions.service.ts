import "server-only";
import { getStripeClient } from "@/lib/stripeClient";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { normalizeCustomerEmail } from "@/services/stripeCustomer.service";

export type Promotion = {
  id: string; code: string; stripe_coupon_id: string; stripe_promotion_id: string;
  kind: "percent" | "fixed"; value: number; expires_at: string | null;
  max_redemptions: number | null; minimum_pence: number | null;
  first_time_only: boolean; once_per_customer: boolean; active: boolean;
  created_at: string;
};

export class PromotionUnavailableError extends Error {
  constructor() { super("This code is unavailable for this order."); }
}

export async function listPromotions() {
  const { data, error } = await getSupabaseAdmin().from("promotions").select("*").order("created_at", { ascending: false });
  if (error) throw new Error("Unable to load promotions.");
  return (data ?? []) as Promotion[];
}

export async function getPromotionByCode(code: string): Promise<Promotion | null> {
  const { data, error } = await getSupabaseAdmin().from("promotions").select("*").eq("code", code.trim().toUpperCase()).maybeSingle();
  if (error) throw new Error("Unable to check the code.");
  return data as Promotion | null;
}

export async function checkPromotion(code: string, email: string, subtotalPence: number, orderId?: string) {
  const promotion = await getPromotionByCode(code);
  if (!promotion?.active || (promotion.expires_at && new Date(promotion.expires_at).getTime() <= Date.now())) throw new PromotionUnavailableError();
  if (promotion.minimum_pence && subtotalPence < promotion.minimum_pence) throw new PromotionUnavailableError();
  const stripeCode = await getStripeClient().promotionCodes.retrieve(promotion.stripe_promotion_id);
  if (!stripeCode.active || stripeCode.times_redeemed >= (stripeCode.max_redemptions ?? Number.MAX_SAFE_INTEGER)) throw new PromotionUnavailableError();
  const normalized = normalizeCustomerEmail(email);
  if (promotion.first_time_only) {
    const { count, error } = await getSupabaseAdmin().from("orders").select("id", { head: true, count: "exact" })
      .eq("customer_email_normalized", normalized).eq("payment_status", "paid");
    if (error) throw new Error("Unable to confirm code eligibility.");
    if (count) throw new PromotionUnavailableError();
  }
  if (promotion.once_per_customer) {
    const { data, error } = await getSupabaseAdmin().from("promotion_uses")
      .select("order_id,status,expires_at").eq("promotion_id", promotion.id).eq("normalized_email", normalized).maybeSingle();
    if (error) throw new Error("Unable to confirm code eligibility.");
    if (data && (data.status === "paid" || data.order_id !== orderId)) throw new PromotionUnavailableError();
  }
  const discountPence = promotion.kind === "percent"
    ? Math.round(subtotalPence * promotion.value / 100)
    : Math.min(subtotalPence, promotion.value);
  if (subtotalPence - discountPence < 30) throw new PromotionUnavailableError();
  return { promotion, discountPence, totalPence: subtotalPence - discountPence };
}

export async function reservePromotion(promotion: Promotion, email: string, orderId: string) {
  if (!promotion.once_per_customer) return;
  const { data, error } = await getSupabaseAdmin().rpc("reserve_promotion_use", {
    p_promotion_id: promotion.id, p_email: normalizeCustomerEmail(email), p_order_id: orderId,
    p_expires_at: new Date(Date.now() + 61 * 60_000).toISOString(),
  });
  if (error || !data) throw new PromotionUnavailableError();
}

export async function finishPromotion(orderId: string, paid: boolean, sessionId?: string) {
  const { error } = await getSupabaseAdmin().rpc("finish_promotion_use", { p_order_id: orderId, p_paid: paid, p_session_id: sessionId ?? null });
  if (error) throw new Error("Unable to record promotion usage.");
}

export async function getActiveBanner() {
  const { data: banner, error } = await getSupabaseAdmin().from("promotion_banner")
    .select("promotion_id,message").eq("id", true).single();
  if (error || !banner?.promotion_id || !banner.message) return null;
  const { data: promotion, error: promoError } = await getSupabaseAdmin().from("promotions")
    .select("id,code,active,expires_at,stripe_promotion_id").eq("id", banner.promotion_id).maybeSingle();
  if (promoError || !promotion?.active || (promotion.expires_at && new Date(promotion.expires_at).getTime() <= Date.now())) return null;
  try {
    const stripeCode = await getStripeClient().promotionCodes.retrieve(promotion.stripe_promotion_id);
    if (!stripeCode.active || stripeCode.times_redeemed >= (stripeCode.max_redemptions ?? Number.MAX_SAFE_INTEGER)) return null;
  } catch { return null; }
  return { message: banner.message as string, code: promotion.code as string };
}
