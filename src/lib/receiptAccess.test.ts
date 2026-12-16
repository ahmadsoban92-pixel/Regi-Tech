import { describe, expect, it } from "vitest";
import { createReceiptToken, verifyReceiptToken } from "./receiptAccess";

describe("printable receipt access", () => {
  const hash = "a".repeat(64);

  it("accepts only the correct order-specific token", () => {
    const token = createReceiptToken("RT-26123456", hash);
    expect(verifyReceiptToken("RT-26123456", hash, token)).toBe(true);
    expect(verifyReceiptToken("RT-26123457", hash, token)).toBe(false);
    expect(verifyReceiptToken("RT-26123456", "b".repeat(64), token)).toBe(false);
    expect(verifyReceiptToken("RT-26123456", hash, "bad")).toBe(false);
  });
});
