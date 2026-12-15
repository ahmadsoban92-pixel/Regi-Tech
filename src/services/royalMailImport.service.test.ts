import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { importRoyalMailOrder } from "./royalMailImport.service";
import { isRoyalMailAutoImportEnabled } from "@/lib/env";

const order = {
  reference: "RT-26123456", createdAt: "2026-12-04T12:00:00Z",
  customer: {
    firstName: "Alex", lastName: "Rider", email: "alex@example.com", telephone: "07123456789",
    deliveryAddress: { addressLine1: "12 High Street", addressLine2: "", town: "Leeds", county: "", postcode: "LS1 1AA", country: "United Kingdom" },
  },
  subtotalPence: 1799, deliveryPence: 0, totalPence: 1799,
};

describe("Click & Drop import", () => {
  it("stays disabled until explicitly enabled", () => {
    vi.stubEnv("ROYAL_MAIL_AUTO_IMPORT_ENABLED", "false");
    expect(isRoyalMailAutoImportEnabled()).toBe(false);
    vi.stubEnv("ROYAL_MAIL_AUTO_IMPORT_ENABLED", "true");
    expect(isRoyalMailAutoImportEnabled()).toBe(true);
    vi.unstubAllEnvs();
  });

  it("reuses a matching Royal Mail order after an uncertain earlier response", async () => {
    const api = { findOrder: vi.fn().mockResolvedValue({ orderIdentifier: 123, trackingNumber: "" }), createOrder: vi.fn() };
    await expect(importRoyalMailOrder(api, order)).resolves.toMatchObject({ orderIdentifier: 123 });
    expect(api.createOrder).not.toHaveBeenCalled();
  });

  it("creates only an unposted order when the reference is absent", async () => {
    const api = { findOrder: vi.fn().mockResolvedValue(null), createOrder: vi.fn().mockResolvedValue({ orderIdentifier: 124, trackingNumber: "" }) };
    await importRoyalMailOrder(api, order);
    const payload = api.createOrder.mock.calls[0][1];
    expect(payload.items[0].postageDetails).toBeUndefined();
    expect(payload.items[0].label).toBeUndefined();
    expect(payload.items[0].recipient.address.postcode).toBe("LS1 1AA");
    expect(payload.items[0].billing.address.postcode).toBe("LS1 1AA");
  });
});
