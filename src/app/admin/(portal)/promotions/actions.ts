"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminActionState } from "@/lib/adminActionState";
import { checkAdminUsersRateLimit } from "@/lib/rateLimit";
import { requireOwner } from "@/services/adminAuth.service";
import { createPromotion, savePromotionBanner, setPromotionActive } from "@/services/adminPromotions.service";

const createSchema = z.object({
  code: z.string().trim().min(2).max(64).regex(/^[A-Za-z0-9-]+$/),
  kind: z.enum(["percent", "fixed"]),
  value: z.string(),
  expiry: z.string(),
  limit: z.string(),
  minimum: z.string(),
});

function money(value: string) {
  if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(value)) throw new Error("Enter a valid GBP amount.");
  const [pounds, pennies = ""] = value.split(".");
  return Number(pounds) * 100 + Number(pennies.padEnd(2, "0"));
}

async function authorize() {
  const owner = await requireOwner();
  const limit = await checkAdminUsersRateLimit(owner.userId);
  if (!limit.allowed) throw new Error("Too many changes. Please try again later.");
  return owner;
}

function failure(error: unknown): AdminActionState {
  return { success: false, message: error instanceof Error ? error.message : "Unable to update promotions." };
}

export async function createPromotionAction(_state: AdminActionState, form: FormData): Promise<AdminActionState> {
  try {
    const owner = await authorize();
    const input = createSchema.safeParse(Object.fromEntries(form));
    if (!input.success) throw new Error("Check the code and discount fields.");
    const value = input.data.kind === "percent" ? Number(input.data.value) : money(input.data.value);
    if (!Number.isInteger(value) || value < 1 || (input.data.kind === "percent" && value >= 100)) throw new Error("Enter a discount between 1% and 99%, or a positive GBP amount.");
    const limit = input.data.limit ? Number(input.data.limit) : null;
    if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 1_000_000)) throw new Error("Enter a valid redemption limit.");
    const expiresAt = input.data.expiry ? new Date(`${input.data.expiry}T23:59:59Z`).toISOString() : null;
    if (expiresAt && Date.parse(expiresAt) <= Date.now()) throw new Error("Choose a future expiry date.");
    const minimumPence = input.data.minimum ? money(input.data.minimum) : null;
    await createPromotion({
      code: input.data.code, kind: input.data.kind, value, expiresAt, maxRedemptions: limit,
      minimumPence, firstTimeOnly: form.get("firstTimeOnly") === "on",
      oncePerCustomer: form.get("firstTimeOnly") === "on" || form.get("oncePerCustomer") === "on",
    }, owner.userId);
    revalidatePath("/admin/promotions");
    return { success: true, message: "Code created inactive. Activate it when ready." };
  } catch (error) { return failure(error); }
}

export async function setPromotionActiveAction(_state: AdminActionState, form: FormData): Promise<AdminActionState> {
  try {
    await authorize();
    const id = z.uuid().parse(form.get("id"));
    const active = form.get("active") === "true";
    await setPromotionActive(id, active);
    revalidatePath("/admin/promotions"); revalidatePath("/");
    return { success: true, message: active ? "Code activated." : "Code paused." };
  } catch (error) { return failure(error); }
}

export async function savePromotionBannerAction(_state: AdminActionState, form: FormData): Promise<AdminActionState> {
  try {
    const owner = await authorize();
    const message = z.string().trim().max(160).parse(form.get("message"));
    const rawId = form.get("promotionId");
    const id = rawId ? z.uuid().parse(rawId) : null;
    await savePromotionBanner(id, message, owner.userId);
    revalidatePath("/admin/promotions"); revalidatePath("/");
    return { success: true, message: "Banner saved. It appears only while the selected code is active." };
  } catch (error) { return failure(error); }
}
