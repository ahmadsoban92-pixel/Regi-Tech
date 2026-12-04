import { sendError, sendSuccess } from "@/lib/apiResponse";
import { getRoyalMailWorkerSecret, ServerConfigurationError } from "@/lib/env";
import { verifyWorkerAuthorization } from "@/lib/emailWorkerAuthorization";
import { processRoyalMailImports } from "@/services/royalMailImport.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (!verifyWorkerAuthorization(request.headers.get("authorization"), getRoyalMailWorkerSecret())) {
      return sendError("Unauthorized.", 401);
    }
    return sendSuccess(await processRoyalMailImports({ limit: 1 }), "Click & Drop imports processed.");
  } catch (error) {
    if (error instanceof ServerConfigurationError) return sendError("Click & Drop import is not configured.", 503);
    console.error("Click & Drop import processing failed.");
    return sendError("Unable to process Click & Drop imports.", 500);
  }
}
