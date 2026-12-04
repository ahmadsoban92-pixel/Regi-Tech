import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createDefaultConfiguration } from "@/lib/productCatalog";
import { getOrderTotalPence, getPriceBreakdown } from "@/lib/orderPricing";
import { DEFAULT_PRICE_CATALOG, PRICE_FIELDS, validatePriceCatalog } from "@/lib/pricingCatalog";

describe("published pricing", () => {
  it("has one valid editable price for every current base and paid option", () => {
    expect(validatePriceCatalog(DEFAULT_PRICE_CATALOG.prices)).toBe(true);
    expect(Object.keys(DEFAULT_PRICE_CATALOG.prices).sort()).toEqual(PRICE_FIELDS.map((field) => field.key).sort());
  });

  it("seeds the database with exactly the current public price catalogue", () => {
    const migration = readFileSync("supabase/migrations/20261203233605_promotions_pricing.sql", "utf8");
    const seed = migration.match(/insert into public\.pricing_catalog[\s\S]*?values \(true, '([\s\S]*?)'::jsonb\);/);
    expect(seed).not.toBeNull();
    expect(JSON.parse(seed![1])).toEqual(DEFAULT_PRICE_CATALOG.prices);
  });

  it("uses a published revision for both the base and shared add-ons", () => {
    const catalog = { revision: 2, prices: { ...DEFAULT_PRICE_CATALOG.prices, "base:crystal-3d": 2499, "border:Black": 350, "logo:BMW": 250 } };
    const config = { ...createDefaultConfiguration("crystal-3d", "AB12 CDE"), innerBorder: "Black" as const, outerBorder: "Black" as const, logo: "BMW" as const };
    expect(getOrderTotalPence(config, catalog)).toBe(2499 + 350 + 350 + 250);
    expect(getPriceBreakdown(config, catalog).map((line) => line.amount)).toEqual([24.99, 3.5, 3.5, 2.5]);
  });
});
