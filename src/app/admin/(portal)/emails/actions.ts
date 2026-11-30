"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { AdminActionState } from "@/lib/adminActionState";
import { scheduleEmailOutboxProcessing } from "@/lib/emailScheduling";
import { requireOwner } from "@/services/adminAuth.service";
import { retryEmailDelivery } from "@/services/adminEmails.service";

export async function retryEmailAction(
  _state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const parsed = z.string().uuid().safeParse(formData.get("id"));
  if (!parsed.success) return { success: false, message: "Invalid email delivery." };
  await requireOwner();
  try {
    await retryEmailDelivery(parsed.data);
    scheduleEmailOutboxProcessing();
    revalidatePath("/admin/emails");
    return { success: true, message: "Email queued for another delivery attempt." };
  } catch (error) {
    return { success: false, message: error instanceof Error ? error.message : "Unable to retry this email." };
  }
}
