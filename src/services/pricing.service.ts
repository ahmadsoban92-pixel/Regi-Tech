import "server-only";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { validatePriceCatalog, type PriceCatalog } from "@/lib/pricingCatalog";

export async function getActivePricing(): Promise<PriceCatalog> {
  const { data, error } = await getSupabaseAdmin().from("pricing_catalog")
    .select("revision,active_prices").eq("id", true).single();
  if (error || !data || !validatePriceCatalog(data.active_prices as Record<string, number>)) {
    throw new Error("Current prices are unavailable.");
  }
  return { revision: data.revision, prices: data.active_prices as Record<string, number> };
}

export async function getPricingEditor() {
  const { data, error } = await getSupabaseAdmin().from("pricing_catalog")
    .select("revision,active_prices,draft_prices,updated_at").eq("id", true).single();
  if (error || !data) throw new Error("Unable to load prices.");
  const { data: history, error: historyError } = await getSupabaseAdmin().from("pricing_history")
    .select("revision,actor_id,published_at").order("revision", { ascending: false }).limit(10);
  if (historyError) throw new Error("Unable to load price history.");
  return { revision: data.revision as number, updatedAt: data.updated_at as string, active: data.active_prices as Record<string, number>, draft: data.draft_prices as Record<string, number> | null, history: history ?? [] };
}

export async function savePricingDraft(prices: Record<string, number>, expectedRevision: number, expectedUpdatedAt: string) {
  if (!validatePriceCatalog(prices)) throw new Error("Enter valid prices for every item.");
  const { data, error } = await getSupabaseAdmin().from("pricing_catalog")
    .update({ draft_prices: prices, updated_at: new Date().toISOString() })
    .eq("id", true).eq("revision", expectedRevision).eq("updated_at", expectedUpdatedAt).select("revision").single();
  if (error || !data) throw new Error("Prices changed while you were editing. Reload and try again.");
}

export async function publishPricingDraft(actorId: string, expectedRevision: number, expectedUpdatedAt: string) {
  const { data, error } = await getSupabaseAdmin().rpc("publish_pricing", { p_actor_id: actorId, p_expected_revision: expectedRevision, p_expected_updated_at: expectedUpdatedAt });
  if (error || !data) throw new Error("The draft could not be published. Reload and try again.");
  return data as number;
}
