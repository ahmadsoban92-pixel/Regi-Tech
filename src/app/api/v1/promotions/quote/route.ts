import type { NextRequest } from "next/server";
import { z } from "zod";
import { sendError, sendSuccess } from "@/lib/apiResponse";
import { cartItemSchema } from "@/lib/orderSchemas";
import { getCartTotalPence } from "@/lib/orderPricing";
import { getRequestIdentifier } from "@/lib/request";
import { checkPromotionQuoteRateLimit } from "@/lib/rateLimit";
import { getActivePricing } from "@/services/pricing.service";
import { checkPromotion, PromotionUnavailableError } from "@/services/promotions.service";
import { ORDER_ACCESS_COOKIE } from "@/lib/orderAccess";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  code: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9-]+$/),
  email: z.email().max(254),
  pricingRevision: z.number().int().positive(),
  items: z.array(cartItemSchema).min(1).max(20),
});

export async function POST(request: NextRequest) {
  try {
    const limit = await checkPromotionQuoteRateLimit(getRequestIdentifier(request));
    if (!limit.allowed) return sendError("Too many code checks. Please try again shortly.", 429);
    const raw = await request.text();
    if (raw.length > 60_000) return sendError("The order is too large.", 400);
    const input = schema.safeParse(JSON.parse(raw));
    if (!input.success) return sendError("Enter a valid email and code.", 400);
    const pricing = await getActivePricing();
    if (pricing.revision !== input.data.pricingRevision) return sendError("Prices changed. Review the updated total.", 409);
    const subtotalPence = getCartTotalPence(input.data.items, pricing);
    const result = await checkPromotion(input.data.code, input.data.email, subtotalPence, undefined, request.cookies.get(ORDER_ACCESS_COOKIE)?.value);
    return sendSuccess({ revision: pricing.revision, code: result.promotion.code, subtotalPence, discountPence: result.discountPence, totalPence: result.totalPence }, "Code applied.");
  } catch (error) {
    if (error instanceof PromotionUnavailableError) return sendError(error.message, 400);
    if (error instanceof SyntaxError) return sendError("Enter a valid code.", 400);
    console.error("Promotion quote failed", error);
    return sendError("Unable to check this code right now.", 503);
  }
}
