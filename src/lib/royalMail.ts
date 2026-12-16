export type ParcelMeasurements = { weightGrams: number; lengthMm: number; widthMm: number; depthMm: number };

export type RoyalMailService = { code: "TRS48" | "TPS48"; label: string; packageFormat: "largeLetter" | "smallParcel" | "mediumParcel" };

export type RoyalMailOrderSource = {
  reference: string;
  createdAt: string;
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    telephone: string;
    deliveryAddress: RoyalMailAddress;
    billingAddress?: RoyalMailAddress;
  };
  subtotalPence: number;
  discountPence?: number;
  deliveryPence: number;
  totalPence: number;
};

type RoyalMailAddress = { addressLine1: string; addressLine2: string; town: string; county: string; postcode: string; country: string };

export function assertRoyalMailBookingAllowed(order: { paymentStatus: string; verificationStatus: string; fulfilmentStatus: string }) {
  if (order.paymentStatus !== "paid" ||
      !["approved", "not_required"].includes(order.verificationStatus) ||
      order.fulfilmentStatus !== "in_production") {
    throw new Error("The order must be paid, verified and in production before booking Royal Mail.");
  }
}

function isPositiveInteger(value: number) {
  return Number.isSafeInteger(value) && value > 0;
}

export function selectRoyalMailService(parcel: ParcelMeasurements): RoyalMailService {
  if (!isPositiveInteger(parcel.weightGrams) || parcel.weightGrams > 20000 ||
      !isPositiveInteger(parcel.lengthMm) || !isPositiveInteger(parcel.widthMm) || !isPositiveInteger(parcel.depthMm)) {
    throw new Error("Enter a valid packed weight and all three parcel dimensions.");
  }
  const [shortest, middle, longest] = [parcel.lengthMm, parcel.widthMm, parcel.depthMm].sort((a, b) => a - b);
  if (parcel.weightGrams <= 750 && shortest < 20 && middle < 220 && longest < 300) {
    return { code: "TRS48", label: "Tracked 48 LBT", packageFormat: "largeLetter" };
  }
  if (parcel.weightGrams <= 2000 && longest <= 450 && middle <= 350 && shortest <= 160) {
    return { code: "TPS48", label: "Tracked 48", packageFormat: "smallParcel" };
  }
  if (longest <= 610 && middle <= 460 && shortest <= 460) {
    return { code: "TPS48", label: "Tracked 48", packageFormat: "mediumParcel" };
  }
  throw new Error("The packed parcel exceeds the supported Tracked 48 dimensions. Arrange shipping manually.");
}

function pounds(pence: number) {
  if (!Number.isSafeInteger(pence) || pence < 0) throw new Error("Order amount is invalid.");
  return Number((pence / 100).toFixed(2));
}

export function buildRoyalMailOrder(order: RoyalMailOrderSource, parcel: ParcelMeasurements) {
  const service = selectRoyalMailService(parcel);
  const [depthMm, heightMm, widthMm] = [parcel.lengthMm, parcel.widthMm, parcel.depthMm].sort((a, b) => a - b);
  const item = buildRoyalMailImportOrder(order).items[0];
  return {
    items: [{
      ...item,
      packages: [{
        weightInGrams: parcel.weightGrams,
        packageFormatIdentifier: service.packageFormat,
        dimensions: { heightInMms: heightMm, widthInMms: widthMm, depthInMms: depthMm },
      }],
      postageDetails: { serviceCode: service.code, serviceRegisterCode: "01" },
      label: { includeLabelInResponse: false },
    }],
  };
}

/** Import recipient and order details only. Click & Drop staff apply postage later. */
export function buildRoyalMailImportOrder(order: RoyalMailOrderSource) {
  const address = order.customer.deliveryAddress;
  const billingAddress = order.customer.billingAddress ?? address;
  if (!order.reference || order.reference.length > 40) throw new Error("The order is missing a valid reference.");
  for (const [kind, value] of [["delivery", address], ["billing", billingAddress]] as const) {
    if (!/^(united kingdom|uk|gb|great britain|england|scotland|wales|northern ireland)$/i.test(value.country.trim())) {
      throw new Error(`Royal Mail currently supports UK ${kind} addresses only.`);
    }
    if (!value.addressLine1.trim() || !value.town.trim() || !value.postcode.trim()) {
      throw new Error(`The order is missing a valid ${kind} address.`);
    }
    if ([value.addressLine1, value.addressLine2, value.town, value.county].some((part) => part.trim().length > 100) ||
        value.postcode.trim().length > 20) {
      throw new Error(`The ${kind} address exceeds Royal Mail's address limits.`);
    }
  }
  const discountedSubtotal = order.subtotalPence - (order.discountPence ?? 0);
  if (!Number.isSafeInteger(discountedSubtotal) || discountedSubtotal < 0 || discountedSubtotal + order.deliveryPence !== order.totalPence) {
    throw new Error("The paid order totals do not reconcile for Royal Mail.");
  }
  const fullName = `${order.customer.firstName} ${order.customer.lastName}`.trim();
  const royalMailAddress = (value: RoyalMailAddress) => ({
    fullName,
    addressLine1: value.addressLine1.trim(),
    ...(value.addressLine2.trim() ? { addressLine2: value.addressLine2.trim() } : {}),
    city: value.town.trim(),
    ...(value.county.trim() ? { county: value.county.trim() } : {}),
    postcode: value.postcode.trim(),
    countryCode: "GBR",
  });
  return {
    items: [{
      orderReference: order.reference,
      isRecipientABusiness: false,
      recipient: {
        address: royalMailAddress(address),
        ...(order.customer.email.trim() ? { emailAddress: order.customer.email.trim() } : {}),
        ...(order.customer.telephone.trim().length <= 25 && order.customer.telephone.trim() ? { phoneNumber: order.customer.telephone.trim() } : {}),
      },
      billing: {
        address: royalMailAddress(billingAddress),
        ...(order.customer.email.trim() ? { emailAddress: order.customer.email.trim() } : {}),
      },
      orderDate: order.createdAt,
      subtotal: pounds(discountedSubtotal),
      shippingCostCharged: pounds(order.deliveryPence),
      total: pounds(order.totalPence),
      currencyCode: "GBP",
    }],
  };
}

export function parseRoyalMailCreatedOrder(response: unknown, reference: string): { orderIdentifier: number; trackingNumber: string } {
  if (!response || typeof response !== "object") throw new Error("Royal Mail returned an invalid booking response.");
  const result = response as { successCount?: unknown; errorsCount?: unknown; createdOrders?: unknown };
  if (result.successCount !== 1 || result.errorsCount !== 0 || !Array.isArray(result.createdOrders)) {
    throw new Error("Royal Mail did not accept the order.");
  }
  const created = result.createdOrders.find((item) => item && typeof item === "object" && item.orderReference === reference);
  if (!created || !Number.isSafeInteger(created.orderIdentifier) || created.orderIdentifier <= 0) {
    throw new Error("Royal Mail did not return a matching order identifier.");
  }
  const tracking = typeof created.trackingNumber === "string" ? created.trackingNumber :
    Array.isArray(created.packages) && typeof created.packages[0]?.trackingNumber === "string" ? created.packages[0].trackingNumber : "";
  return { orderIdentifier: created.orderIdentifier, trackingNumber: tracking };
}
