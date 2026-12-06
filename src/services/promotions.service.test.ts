import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  paidOrders: 0,
  existingUse: null as null | { order_id: string; status: string; expires_at: string },
  existingOrder: null as null | { id: string; reference: string; payment_status: string; checkout_access_token_hash: string; stripe_checkout_session_id: string },
  stripeActive: true, redeemed: 0, sessionStatus: "open" as "open" | "expired" | "complete",
  superseded: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/stripeClient", () => ({ getStripeClient: () => ({
  promotionCodes: { retrieve: async () => ({ active: state.stripeActive, times_redeemed: state.redeemed, max_redemptions: 5 }) },
  checkout: { sessions: {
    retrieve: async () => ({ status: state.sessionStatus }),
    expire: async () => { state.sessionStatus = "expired"; return { status: "expired" }; },
  } },
}) }));
vi.mock("@/lib/supabaseAdmin", () => ({ getSupabaseAdmin: () => ({
  rpc: async (name: string) => { if (name === "supersede_unpaid_promotion_checkout") state.superseded = true; return { data: true, error: null }; },
  from: (table: string) => {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: table === "promotions" ? promotion : table === "orders" ? state.existingOrder : state.existingUse, error: null }),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({ count: state.paidOrders, error: null }).then(resolve),
  };
  return query;
} }) }));

import { createOrderAccess } from "@/lib/orderAccess";
import { checkPromotion, PromotionUnavailableError, replaceUnpaidPromotionCheckout } from "@/services/promotions.service";

let promotion: { id: string; code: string; stripe_coupon_id: string; stripe_promotion_id: string; kind: "percent" | "fixed"; value: number; expires_at: string | null; max_redemptions: number | null; minimum_pence: number | null; first_time_only: boolean; once_per_customer: boolean; active: boolean; created_at: string } = {
  id: "promotion-id", code: "WELCOME10", stripe_coupon_id: "coupon-id", stripe_promotion_id: "stripe-promo-id",
  kind: "percent" as const, value: 10, expires_at: null, max_redemptions: 5, minimum_pence: null,
  first_time_only: true, once_per_customer: true, active: true, created_at: "2026-12-01T00:00:00Z",
};

describe("first-order promotion eligibility", () => {
  beforeEach(() => { state.paidOrders = 0; state.existingUse = null; state.existingOrder = null; state.stripeActive = true; state.redeemed = 0; state.sessionStatus = "open"; state.superseded = false; promotion = { ...promotion, kind: "percent", value: 10, minimum_pence: null, first_time_only: true, once_per_customer: true, active: true, expires_at: null }; });

  it("accepts a new email regardless of case and estimates the discount", async () => {
    const result = await checkPromotion("welcome10", "  New@Example.COM  ", 1999);
    expect(result).toMatchObject({ discountPence: 200, totalPence: 1799 });
  });

  it("rejects an email with an earlier paid order", async () => {
    state.paidOrders = 1;
    await expect(checkPromotion("WELCOME10", "buyer@example.com", 1999)).rejects.toBeInstanceOf(PromotionUnavailableError);
  });

  it("rejects an existing paid or outstanding use", async () => {
    state.existingUse = { order_id: "earlier", status: "paid", expires_at: new Date(Date.now() - 60_000).toISOString() };
    await expect(checkPromotion("WELCOME10", "buyer@example.com", 1999)).rejects.toBeInstanceOf(PromotionUnavailableError);
    state.existingUse = { order_id: "pending", status: "reserved", expires_at: new Date(Date.now() + 60_000).toISOString() };
    await expect(checkPromotion("WELCOME10", "buyer@example.com", 1999)).rejects.toBeInstanceOf(PromotionUnavailableError);
  });

  it("allows the same browser to replace an unpaid Checkout session after expiring it at Stripe", async () => {
    const access = createOrderAccess("RT-TEST");
    state.existingUse = { order_id: "earlier", status: "reserved", expires_at: new Date(Date.now() + 60_000).toISOString() };
    state.existingOrder = { id: "earlier", reference: "RT-TEST", payment_status: "pending_payment", checkout_access_token_hash: access.tokenHash, stripe_checkout_session_id: "cs_test_old" };
    await expect(checkPromotion("WELCOME10", "buyer@example.com", 1999)).rejects.toBeInstanceOf(PromotionUnavailableError);
    await expect(checkPromotion("WELCOME10", "buyer@example.com", 1999, undefined, access.cookieValue)).resolves.toMatchObject({ totalPence: 1799 });
    await replaceUnpaidPromotionCheckout("WELCOME10", "buyer@example.com", access.cookieValue);
    expect(state.sessionStatus).toBe("expired");
    expect(state.superseded).toBe(true);
  });

  it("never replaces a completed session or one without the original browser token", async () => {
    const access = createOrderAccess("RT-TEST");
    state.existingUse = { order_id: "earlier", status: "reserved", expires_at: new Date(Date.now() + 60_000).toISOString() };
    state.existingOrder = { id: "earlier", reference: "RT-TEST", payment_status: "pending_payment", checkout_access_token_hash: access.tokenHash, stripe_checkout_session_id: "cs_test_old" };
    await replaceUnpaidPromotionCheckout("WELCOME10", "buyer@example.com", "other.token");
    expect(state.superseded).toBe(false);
    state.sessionStatus = "complete";
    await expect(replaceUnpaidPromotionCheckout("WELCOME10", "buyer@example.com", access.cookieValue)).rejects.toBeInstanceOf(PromotionUnavailableError);
    expect(state.superseded).toBe(false);
  });

  it("rejects paused or exhausted codes before checkout", async () => {
    state.stripeActive = false;
    await expect(checkPromotion("WELCOME10", "new@example.com", 1999)).rejects.toBeInstanceOf(PromotionUnavailableError);
    state.stripeActive = true; state.redeemed = 5;
    await expect(checkPromotion("WELCOME10", "new@example.com", 1999)).rejects.toBeInstanceOf(PromotionUnavailableError);
  });

  it("applies a fixed discount but rejects an order below its minimum or payment floor", async () => {
    promotion = { ...promotion, kind: "fixed", value: 500, minimum_pence: 1000, first_time_only: false };
    await expect(checkPromotion("WELCOME10", "new@example.com", 999)).rejects.toBeInstanceOf(PromotionUnavailableError);
    expect((await checkPromotion("WELCOME10", "new@example.com", 1399)).totalPence).toBe(899);
    promotion = { ...promotion, minimum_pence: null, value: 1400 };
    await expect(checkPromotion("WELCOME10", "new@example.com", 1399)).rejects.toBeInstanceOf(PromotionUnavailableError);
  });
});
