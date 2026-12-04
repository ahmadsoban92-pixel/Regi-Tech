import { sendError, sendSuccess } from "@/lib/apiResponse";
import { getActivePricing } from "@/services/pricing.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try { return sendSuccess(await getActivePricing(), "Current prices."); }
  catch (error) { console.error("Pricing unavailable", error); return sendError("Current prices are unavailable.", 503); }
}
