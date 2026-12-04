import { describe, expect, it } from "vitest";
import type { CheckoutSubmissionValues } from "@/lib/orderSchemas";
import { createDefaultConfiguration } from "@/lib/productCatalog";
import { canonicalizeCheckoutSubmission } from "@/services/orderValidation.service";
import { DEFAULT_PRICE_CATALOG } from "@/lib/pricingCatalog";

const customer = {
  firstName: "Test",
  lastName: "Customer",
  email: "test@example.com",
  telephone: "07123456789",
  deliveryAddress: { addressLine1: "1 Test Road", addressLine2: "", town: "Reading", county: "", postcode: "RG1 6LB", country: "United Kingdom" },
  billingSameAsDelivery: true,
  billingAddress: { addressLine1: "", addressLine2: "", town: "", county: "", postcode: "", country: "United Kingdom" },
  additionalNotes: "",
};

describe("checkout order validation", () => {
  it("rejects a cart revision that changed before payment", () => {
    const submission: CheckoutSubmissionValues = {
      items: [{ id: "stale", config: createDefaultConfiguration("2d-road-legal", "AB12CDE"), quantity: 1 }],
      customer, orderNotes: "", pricingRevision: 1,
    };
    const current = { revision: 2, prices: { ...DEFAULT_PRICE_CATALOG.prices, "base:2d-road-legal": 1599 } };
    expect(() => canonicalizeCheckoutSubmission(submission, {}, current)).toThrow("Prices changed");
    submission.pricingRevision = 2;
    const result = canonicalizeCheckoutSubmission(submission, {}, current);
    expect(result.subtotalPence).toBe(1599);
    expect(result.items[0].config.basePrice).toBe(15.99);
  });

  it("allows a road-legal order without a V5C upload", () => {
    const submission: CheckoutSubmissionValues = {
      items: [{ id: "road-line", config: createDefaultConfiguration("2d-road-legal", "AB12CDE"), quantity: 1 }],
      customer,
      orderNotes: "",
    };
    const result = canonicalizeCheckoutSubmission(submission, { "road-line": { artwork: null, v5c: null } });
    expect(result.items[0].files.v5c).toBeNull();
  });

  it("continues to require artwork when Other Logo is selected", () => {
    const submission: CheckoutSubmissionValues = {
      items: [{ id: "art-line", config: { ...createDefaultConfiguration("hand-crafted-show-plate", "AB12 CDE"), logo: "Other Logo" }, quantity: 1 }],
      customer,
      orderNotes: "",
    };
    expect(() => canonicalizeCheckoutSubmission(submission, { "art-line": { artwork: null, v5c: null } })).toThrow("Upload the Other Logo artwork");
  });

  it("rejects prohibited 2D border combinations", () => {
    const submission: CheckoutSubmissionValues = {
      items: [{ id: "tampered-line", config: { ...createDefaultConfiguration("2d-show-plate", "AB12 CDE"), outerBorder: "Mirror Silver" }, quantity: 1 }],
      customer,
      orderNotes: "",
    };
    expect(() => canonicalizeCheckoutSubmission(submission, { "tampered-line": { artwork: null, v5c: null } })).toThrow("outer border is not available");
  });

  it("rejects the removed border slogan position for new orders", () => {
    const submission: CheckoutSubmissionValues = {
      items: [{ id: "legacy-position", config: {
        ...createDefaultConfiguration("hand-crafted-show-plate", "AB12 CDE"),
        innerBorder: "Black",
        sloganMode: "custom",
        sloganText: "Ride with passion",
        sloganPlacement: "border",
      }, quantity: 1 }],
      customer,
      orderNotes: "",
    };
    expect(() => canonicalizeCheckoutSubmission(submission, { "legacy-position": { artwork: null, v5c: null } })).toThrow("slogan position is no longer available");
  });
});
