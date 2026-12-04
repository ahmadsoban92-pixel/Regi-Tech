import { FIXING_OPTIONS, OPTION_PRICES, PRODUCT_RULES } from "@/lib/productCatalog";
import type { ProductId } from "@/types/order";

export type PriceCatalog = { revision: number; prices: Record<string, number> };

export const PRICE_FIELDS = [
  ...Object.values(PRODUCT_RULES).map((rule) => ({ key: `base:${rule.id}`, label: rule.name })),
  { key: "size:Custom", label: "Custom size" },
  { key: "border:Black", label: "Black border (each band)" },
  { key: "border:Mirror Silver", label: "Mirror Silver border (each band)" },
  ...Object.keys(OPTION_PRICES.logos).map((logo) => ({ key: `logo:${logo}`, label: `${logo} logo` })),
  { key: "slogan", label: "Custom slogan" },
  ...Object.keys(OPTION_PRICES.countryFlags).map((flag) => ({ key: `flag:${flag}`, label: `${flag.toUpperCase()} flag` })),
  ...Object.entries(FIXING_OPTIONS).filter(([id]) => id !== "none").map(([id, option]) => ({ key: `fixing:${id}`, label: option.label })),
];

export const DEFAULT_PRICE_CATALOG: PriceCatalog = {
  revision: 1,
  prices: {
    ...Object.fromEntries(Object.values(PRODUCT_RULES).map((rule) => [`base:${rule.id}`, Math.round(rule.basePrice * 100)])),
    "size:Custom": 300,
    "border:Black": 200,
    "border:Mirror Silver": 500,
    ...Object.fromEntries(Object.entries(OPTION_PRICES.logos).map(([key, value]) => [`logo:${key}`, Math.round((value ?? 0) * 100)])),
    slogan: 200,
    ...Object.fromEntries(Object.entries(OPTION_PRICES.countryFlags).map(([key, value]) => [`flag:${key}`, Math.round((value ?? 0) * 100)])),
    ...Object.fromEntries(Object.entries(FIXING_OPTIONS).filter(([id]) => id !== "none").map(([id, option]) => [`fixing:${id}`, Math.round(option.price * 100)])),
  },
};

export function validatePriceCatalog(prices: Record<string, number>) {
  const keys = PRICE_FIELDS.map((field) => field.key);
  return Object.keys(prices).length === keys.length && keys.every((key) => Number.isInteger(prices[key]) && prices[key] >= (key.startsWith("base:") ? 50 : 0) && prices[key] <= 1_000_000);
}

export function pricePence(catalog: PriceCatalog, key: string) {
  return catalog.prices[key] ?? 0;
}

export function basePricePence(catalog: PriceCatalog, productId: ProductId) {
  return pricePence(catalog, `base:${productId}`);
}
