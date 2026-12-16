import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  row: null as null | { id: string; reference: string; payment_status: string; checkout_access_token_hash: string },
  loadOrder: vi.fn(),
  lookup: vi.fn(),
}));

vi.mock("@/lib/supabaseAdmin", () => ({
  getSupabaseAdmin: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: state.lookup }) }) }),
  }),
}));
vi.mock("@/services/emailOutbox.service", () => ({
  emailOutboxRepository: { loadOrder: state.loadOrder },
}));

import { createReceiptToken } from "@/lib/receiptAccess";
import { loadPrintableReceipt } from "./printableReceipt.service";

describe("private printable receipt", () => {
  const reference = "RT-26123456";
  const hash = "a".repeat(64);
  const token = createReceiptToken(reference, hash);

  beforeEach(() => {
    state.row = { id: "order-1", reference, payment_status: "paid", checkout_access_token_hash: hash };
    state.lookup.mockReset().mockImplementation(async () => ({ data: state.row, error: null }));
    state.loadOrder.mockReset().mockResolvedValue({ reference });
  });

  it("rejects malformed or wrong tokens before loading private order data", async () => {
    expect(await loadPrintableReceipt(reference, "bad")).toBeNull();
    expect(await loadPrintableReceipt(reference, "b".repeat(64))).toBeNull();
    expect(state.loadOrder).not.toHaveBeenCalled();
  });

  it("does not show receipts for unpaid orders", async () => {
    state.row!.payment_status = "pending_payment";
    expect(await loadPrintableReceipt(reference, token)).toBeNull();
    expect(state.loadOrder).not.toHaveBeenCalled();
  });

  it("loads the saved paid order only after verifying its token", async () => {
    expect(await loadPrintableReceipt(reference, token)).toEqual({ reference });
    expect(state.loadOrder).toHaveBeenCalledExactlyOnceWith("order-1");
  });
});
