"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { AuthError } from "@supabase/supabase-js";
import type { AdminActionState } from "@/lib/adminActionState";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { requireAdmin } from "@/services/adminAuth.service";

function passwordUpdateErrorMessage(error: AuthError): string {
  switch (error.code) {
    case "weak_password":
      return "This password was rejected by the account's password settings. Use at least 8 characters, including an uppercase letter and a number.";
    case "same_password":
      return "Choose a password you have not used for this account before.";
    case "current_password_required":
      return "This account requires the current password before it can be changed. Ask an owner to send you a password reset link instead of an invitation link.";
    case "reauthentication_needed":
    case "session_expired":
    case "session_not_found":
    case "refresh_token_not_found":
      return "Your invitation session has expired. Ask an owner to send a fresh invitation, then open its link in this browser.";
    default:
      return `Unable to save your password. Please contact the site owner with error code ${error.code || "unknown"}.`;
  }
}

export async function acceptInvitation(_state: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const parsed = z.string().min(20).max(512).safeParse(formData.get("tokenHash"));
  if (!parsed.success) return { success: false, message: "This invitation link is invalid." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: parsed.data, type: "invite" });
  if (error || !data.user) return { success: false, message: "This invitation has expired or has already been used. Ask an owner for a new invitation." };
  const { data: allowed } = await getSupabaseAdmin().from("admin_users").select("active").eq("user_id", data.user.id).eq("active", true).maybeSingle();
  if (!allowed) {
    await supabase.auth.signOut();
    return { success: false, message: "This invitation no longer grants admin access." };
  }
  redirect("/admin/set-password");
}

export async function setInvitedPassword(_state: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdmin();
  const parsed = z.object({
    password: z.string().min(8).max(200).regex(/[A-Z]/).regex(/[0-9]/),
    confirmPassword: z.string(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { success: false, message: "Use at least 8 characters, including an uppercase letter and a number." };
  if (parsed.data.password !== parsed.data.confirmPassword) return { success: false, message: "The passwords do not match." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    console.error("Admin invitation password update failed", {
      code: error.code || "unknown",
      status: error.status,
      name: error.name,
    });
    return { success: false, message: passwordUpdateErrorMessage(error) };
  }
  redirect("/admin");
}
