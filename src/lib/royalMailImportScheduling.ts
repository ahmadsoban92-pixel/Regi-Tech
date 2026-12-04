import "server-only";

import { after } from "next/server";
import { processRoyalMailImports } from "@/services/royalMailImport.service";
import { isRoyalMailAutoImportEnabled } from "@/lib/env";

export function scheduleRoyalMailImportProcessing() {
  if (!isRoyalMailAutoImportEnabled() || !process.env.ROYAL_MAIL_CLICK_DROP_API_KEY?.trim()) return;
  after(async () => {
    try {
      await processRoyalMailImports({ limit: 1 });
    } catch {
      console.warn("Background Click & Drop import failed; the worker will retry.");
    }
  });
}
