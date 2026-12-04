import "server-only";
import { randomUUID } from "node:crypto";
import { getStripeClient } from "@/lib/stripeClient";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { listPromotions } from "@/services/promotions.service";

export type NewPromotion = {
  code: string; kind: "percent" | "fixed"; value: number;
  expiresAt: string | null; maxRedemptions: number | null; minimumPence: number | null;
  firstTimeOnly: boolean; oncePerCustomer: boolean;
};

export async function getPromotionsEditor() {
  const promotions = await listPromotions();
  const { data: banner, error } = await getSupabaseAdmin().from("promotion_banner").select("promotion_id,message").eq("id", true).single();
  if (error) throw new Error("Unable to load the banner settings.");
  const usage = await Promise.all(promotions.map(async (promotion) => {
    try {
      const code = await getStripeClient().promotionCodes.retrieve(promotion.stripe_promotion_id);
      return { id: promotion.id, timesRedeemed: code.times_redeemed, stripeActive: code.active };
    } catch { return { id: promotion.id, timesRedeemed: null, stripeActive: null }; }
  }));
  return { promotions, banner, usage };
}

export async function createPromotion(input: NewPromotion, actorId: string) {
  const code = input.code.trim().toUpperCase();
  const db = getSupabaseAdmin();
  const { data: existing, error: lookupError } = await db.from("promotions").select("id").eq("code", code).maybeSingle();
  if (lookupError) throw new Error("Unable to check existing codes.");
  if (existing) throw new Error("That code already exists.");
  const stripe = getStripeClient();
  const operationId = randomUUID();
  const coupon = await stripe.coupons.create({
    duration: "once", name: `Regi-Tech ${code}`,
    ...(input.kind === "percent" ? { percent_off: input.value } : { amount_off: input.value, currency: "gbp" }),
    metadata: { regitechOperationId: operationId },
  }, { idempotencyKey: `regitech-coupon-${operationId}` });
  let stripePromotionId = "";
  try {
    const promotion = await stripe.promotionCodes.create({
      code, active: false, promotion: { type: "coupon", coupon: coupon.id },
      expires_at: input.expiresAt ? Math.floor(new Date(input.expiresAt).getTime() / 1000) : undefined,
      max_redemptions: input.maxRedemptions ?? undefined,
      restrictions: {
        minimum_amount: input.minimumPence ?? undefined,
        minimum_amount_currency: input.minimumPence ? "gbp" : undefined,
      },
      metadata: { regitechOperationId: operationId },
    }, { idempotencyKey: `regitech-promotion-${operationId}` });
    stripePromotionId = promotion.id;
    const { error } = await db.from("promotions").insert({
      code, stripe_coupon_id: coupon.id, stripe_promotion_id: promotion.id,
      kind: input.kind, value: input.value, expires_at: input.expiresAt,
      max_redemptions: input.maxRedemptions, minimum_pence: input.minimumPence,
      first_time_only: input.firstTimeOnly, once_per_customer: input.oncePerCustomer,
      active: false, created_by: actorId,
    });
    if (error) throw new Error("Unable to save the new code.");
  } catch (error) {
    if (stripePromotionId) await stripe.promotionCodes.update(stripePromotionId, { active: false }).catch(() => undefined);
    throw error;
  }
}

export async function setPromotionActive(id: string, active: boolean) {
  const db = getSupabaseAdmin();
  const { data, error } = await db.from("promotions").select("stripe_promotion_id").eq("id", id).single();
  if (error || !data) throw new Error("Promotion not found.");
  const result = await getStripeClient().promotionCodes.update(data.stripe_promotion_id, { active });
  if (result.active !== active) throw new Error("Stripe did not accept the status change.");
  const { error: saveError } = await db.from("promotions").update({ active }).eq("id", id);
  if (saveError) {
    await getStripeClient().promotionCodes.update(data.stripe_promotion_id, { active: !active }).catch(() => undefined);
    throw new Error("Unable to save the status change.");
  }
}

export async function savePromotionBanner(promotionId: string | null, message: string, actorId: string) {
  if (promotionId) {
    const { data, error } = await getSupabaseAdmin().from("promotions").select("id").eq("id", promotionId).maybeSingle();
    if (error || !data) throw new Error("Select a valid promotion.");
  }
  const { error } = await getSupabaseAdmin().from("promotion_banner")
    .update({ promotion_id: promotionId, message: message.trim(), updated_by: actorId, updated_at: new Date().toISOString() }).eq("id", true);
  if (error) throw new Error("Unable to save the banner.");
}
