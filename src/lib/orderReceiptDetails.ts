export type ReceiptPriceLine = { label: string; amountPence: number };

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function string(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

const flagLabels: Record<string, string> = {
  uk: "United Kingdom", eng: "England", cymru: "Wales", sco: "Scotland",
};

const fixingLabels: Record<string, string> = {
  none: "No fixing kit", "fixing-kit": "Fixing Kit Included",
  "adhesive-kit": "Adhesive Fixing Kit Included", "complete-bundle": "Complete Fixing Bundle",
};

/** Read the paid order's saved choices; never reprice or substitute current catalogue options. */
export function orderItemDetails(value: unknown): string[] {
  const config = object(value);
  const size = string(config.size);
  const customSize = size === "Custom"
    ? `${string(config.customWidth)} × ${string(config.customHeight)} ${string(config.customDimensionUnit) === "cm" ? "cm" : "in"}`
    : size;
  const logo = string(config.logo);
  const slogan = string(config.sloganText);
  const flag = string(config.countryFlag);
  const fixing = string(config.fixing);
  return [
    customSize ? `Size: ${customSize}` : "",
    `Inner border: ${string(config.innerBorder) || "None"}`,
    `Outer border: ${string(config.outerBorder) || "None"}`,
    `Logo: ${logo === "Other Logo" ? string(config.uploadedLogoName) || logo : logo || "None"}`,
    flag && flag !== "none" ? `Country flag: ${flagLabels[flag] || flag}` : "",
    string(config.useType) === "road-legal" ? "Road-legal plate" :
      string(config.sloganMode) === "custom" && slogan
        ? `Slogan: “${slogan}” (${string(config.sloganFont) || "standard"}${string(config.sloganPlacement) === "border" ? ", in bottom border" : ""})`
        : "Slogan: None",
    `Fixings: ${fixingLabels[fixing] || fixing || "None"}`,
    string(config.specialRequirements) ? `Special requirements: ${string(config.specialRequirements)}` : "",
  ].filter(Boolean);
}

export function savedPriceLines(value: unknown): ReceiptPriceLine[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): ReceiptPriceLine[] => {
    const line = object(entry);
    const label = string(line.label);
    const amountPence = line.amountPence;
    return label && typeof amountPence === "number" && Number.isSafeInteger(amountPence) && amountPence >= 0
      ? [{ label, amountPence }] : [];
  });
}
