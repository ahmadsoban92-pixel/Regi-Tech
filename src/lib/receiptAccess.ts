import { createHmac, timingSafeEqual } from "node:crypto";

/** The saved checkout token hash is random per order and never sent to the browser. */
export function createReceiptToken(reference: string, checkoutAccessTokenHash: string) {
  return createHmac("sha256", checkoutAccessTokenHash)
    .update(`regitech-printable-receipt-v1:${reference}`)
    .digest("hex");
}

export function verifyReceiptToken(reference: string, checkoutAccessTokenHash: string, token: string) {
  if (!/^[a-f0-9]{64}$/.test(checkoutAccessTokenHash) || !/^[a-f0-9]{64}$/.test(token)) return false;
  return timingSafeEqual(
    Buffer.from(createReceiptToken(reference, checkoutAccessTokenHash), "hex"),
    Buffer.from(token, "hex"),
  );
}
