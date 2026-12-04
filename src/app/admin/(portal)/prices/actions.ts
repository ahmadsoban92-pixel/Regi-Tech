"use server";

import { revalidatePath } from "next/cache";
import { PRICE_FIELDS } from "@/lib/pricingCatalog";
import { checkAdminUsersRateLimit } from "@/lib/rateLimit";
import type { AdminActionState } from "@/lib/adminActionState";
import { requireOwner } from "@/services/adminAuth.service";
import { publishPricingDraft, savePricingDraft } from "@/services/pricing.service";

function parsePrice(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^\d{1,5}(?:\.\d{1,2})?$/.test(value)) throw new Error("Enter each price in pounds and pence.");
  const [pounds, pennies = ""] = value.split(".");
  return Number(pounds) * 100 + Number(pennies.padEnd(2, "0"));
}

async function authorize() {
  const owner = await requireOwner();
  const limit = await checkAdminUsersRateLimit(owner.userId);
  if (!limit.allowed) throw new Error("Too many changes. Please try again later.");
  return owner;
}

export async function savePriceDraftAction(_state: AdminActionState, form: FormData): Promise<AdminActionState> {
  try {
    await authorize();
    const revision = Number(form.get("revision"));
    const updatedAt = String(form.get("updatedAt") ?? "");
    if (!Number.isInteger(revision) || revision < 1) throw new Error("Reload the prices and try again.");
    if (!Number.isFinite(Date.parse(updatedAt))) throw new Error("Reload the prices and try again.");
    const prices = Object.fromEntries(PRICE_FIELDS.map((field) => [field.key, parsePrice(form.get(field.key))]));
    await savePricingDraft(prices, revision, updatedAt);
    revalidatePath("/admin/prices");
    return { success: true, message: "Draft saved. Review the changes before publishing." };
  } catch (error) { return { success: false, message: error instanceof Error ? error.message : "Unable to save the draft." }; }
}

export async function publishPriceDraftAction(_state: AdminActionState, form: FormData): Promise<AdminActionState> {
  try {
    const owner = await authorize();
    const revision = Number(form.get("revision"));
    const updatedAt = String(form.get("updatedAt") ?? "");
    if (!Number.isInteger(revision) || revision < 1) throw new Error("Reload the prices and try again.");
    if (!Number.isFinite(Date.parse(updatedAt))) throw new Error("Reload the prices and try again.");
    await publishPricingDraft(owner.userId, revision, updatedAt);
    revalidatePath("/admin/prices");
    revalidatePath("/our-plates");
    revalidatePath("/");
    return { success: true, message: "New prices published." };
  } catch (error) { return { success: false, message: error instanceof Error ? error.message : "Unable to publish prices." }; }
}
