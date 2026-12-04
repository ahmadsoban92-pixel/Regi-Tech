import { FIXING_OPTIONS, getCountryFlagDefinition, getProductRule } from "@/lib/productCatalog";
import { DEFAULT_PRICE_CATALOG, pricePence, type PriceCatalog } from "@/lib/pricingCatalog";
import type { CartItem, PlateConfiguration, PriceLine } from "@/types/order";

export function getPriceBreakdown(config: PlateConfiguration, catalog: PriceCatalog = DEFAULT_PRICE_CATALOG): PriceLine[] {
  const rule = getProductRule(config.productId);
  const amount = (key: string) => pricePence(catalog, key) / 100;
  const lines: PriceLine[] = [{ label: `${config.productName} — base price`, amount: amount(`base:${rule.id}`) }];
  const sizePrice = rule.sizes.includes(config.size) ? amount(`size:${config.size}`) : 0;
  const innerPrice = rule.innerBorders.includes(config.innerBorder) ? amount(`border:${config.innerBorder}`) : 0;
  const outerPrice = rule.outerBorders.includes(config.outerBorder) ? amount(`border:${config.outerBorder}`) : 0;
  const logoPrice = rule.logos.includes(config.logo) ? amount(`logo:${config.logo}`) : 0;
  const flagPrice = rule.countryFlags.includes(config.countryFlag) ? amount(`flag:${config.countryFlag}`) : 0;
  const fixingPrice = rule.fixings.includes(config.fixing) ? amount(`fixing:${config.fixing}`) : 0;

  if (sizePrice) lines.push({ label: `${config.size} custom size`, amount: sizePrice });
  if (innerPrice) lines.push({ label: `${config.innerBorder} inner border`, amount: innerPrice });
  if (outerPrice) lines.push({ label: `${config.outerBorder} outer border`, amount: outerPrice });
  if (logoPrice) lines.push({ label: config.logo, amount: logoPrice });
  if (rule.slogan && config.sloganMode === "custom") lines.push({ label: "Slogan", amount: amount("slogan") });
  if (flagPrice) lines.push({ label: getCountryFlagDefinition(config.countryFlag).label, amount: flagPrice });
  if (fixingPrice) lines.push({ label: FIXING_OPTIONS[config.fixing].label, amount: fixingPrice });

  return lines;
}

export function getOrderTotal(config: PlateConfiguration, catalog: PriceCatalog = DEFAULT_PRICE_CATALOG): number {
  return getPriceBreakdown(config, catalog).reduce((total, line) => total + line.amount, 0);
}

export function getOrderTotalPence(config: PlateConfiguration, catalog: PriceCatalog = DEFAULT_PRICE_CATALOG): number {
  return getPriceBreakdown(config, catalog).reduce((total, line) => total + Math.round(line.amount * 100), 0);
}

export function getCartTotal(items: CartItem[], catalog: PriceCatalog = DEFAULT_PRICE_CATALOG): number {
  return items.reduce((total, item) => total + getOrderTotal(item.config, catalog) * item.quantity, 0);
}

export function getCartTotalPence(items: CartItem[], catalog: PriceCatalog = DEFAULT_PRICE_CATALOG): number {
  return items.reduce((total, item) => total + getOrderTotalPence(item.config, catalog) * item.quantity, 0);
}

export function getCartQuantity(items: CartItem[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function formatPrice(value: number): string {
  return `£${value.toFixed(2)}`;
}
