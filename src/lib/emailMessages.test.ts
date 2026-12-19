import { describe, expect, it } from "vitest";
import {
  buildContactAlertMessage,
  buildDispatchMessage,
  buildTrackingMessage,
  buildNewOrderAlertMessage,
  buildOrderConfirmationMessage,
  messageIdForDeduplicationKey,
  type OrderEmailInput,
} from "@/lib/emailMessages";

const order: OrderEmailInput = {
  reference: "RT-26123456",
  customer: { firstName: "Alex", lastName: "Rider", email: "alex@example.com" },
  items: [
    {
      productName: "Crystal 3D",
      registration: "AB76 BCD",
      quantity: 2,
      unitTotalPence: 1999,
      lineTotalPence: 3998,
      useType: "show",
      details: ["Size: 5×7″", "Inner border: Black", "Slogan: “Ride with passion” (Rebel)"],
      priceBreakdown: [{ label: "Base price", amountPence: 1499 }, { label: "Black inner border", amountPence: 500 }],
    },
  ],
  subtotalPence: 3998,
  deliveryPence: 0,
  discountPence: 0,
  totalPence: 3998,
  createdAt: "2026-11-27T05:00:00.000Z",
};

describe("transactional email messages", () => {
  it("escapes customer text in HTML without changing plain text", () => {
    const message = buildOrderConfirmationMessage({
      ...order,
      customer: { ...order.customer, firstName: "Alex <script>alert('x')</script>" },
      items: [{ ...order.items[0], registration: "AB76 & BCD" }],
    });

    expect(message.html).not.toContain("<script>");
    expect(message.html).toContain("Alex &lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;");
    expect(message.html).toContain("AB76 &amp; BCD");
    expect(message.text).toContain("Alex <script>alert('x')</script>");
    expect(message.text).toContain("AB76 & BCD");
  });

  it("renders paid order totals and omits a zero discount", () => {
    const message = buildOrderConfirmationMessage(order);

    expect(message.to).toBe("alex@example.com");
    expect(message.replyTo).toBe("info@regitech.co.uk");
    expect(message.subject).toBe("Order confirmed — RT-26123456");
    expect(message.text).toContain("2 × Crystal 3D — AB76 BCD");
    expect(message.text).toContain("Inner border: Black");
    expect(message.text).toContain("Black inner border: £5.00");
    expect(message.text).toContain("Subtotal: £39.98");
    expect(message.text).toContain("Delivery: Free");
    expect(message.text).toContain("Total paid: £39.98");
    expect(message.html).toContain("/assets/regitech/logo.png");
    expect(message.text).not.toContain("Discount:");
  });

  it("renders a discount and road-legal verification reminder when present", () => {
    const message = buildOrderConfirmationMessage({
      ...order,
      items: [{ ...order.items[0], useType: "road-legal" }],
      discountPence: 500,
      totalPence: 3498,
    });

    expect(message.text).toContain("Discount: -£5.00");
    expect(message.text).toContain("Total paid: £34.98");
    expect(message.text).toContain("Road-legal documents must be approved before dispatch");
  });

  it("provides a protected printable receipt link only when given a valid token", () => {
    const token = "a".repeat(64);
    const message = buildOrderConfirmationMessage({ ...order, receiptToken: token });
    expect(message.html).toContain(`/receipt/${order.reference}?token=${token}`);
    expect(message.text).toContain("View and print your receipt:");
    expect(buildOrderConfirmationMessage({ ...order, receiptToken: "invalid" }).html).not.toContain("View and print receipt");
  });

  it("renders a separate paid-order alert to the business mailbox", () => {
    const message = buildNewOrderAlertMessage(order);
    expect(message.to).toBe("info@regitech.co.uk");
    expect(message.replyTo).toBe("alex@example.com");
    expect(message.subject).toBe("New paid website order — RT-26123456");
    expect(message.text).toContain("Inner border: Black");
    expect(message.text).toContain("/admin/orders/RT-26123456");
    expect(message.html).toContain("/assets/regitech/logo.png");
  });

  it("renders carrier and tracking in a dispatch message", () => {
    const message = buildDispatchMessage({
      reference: order.reference,
      customer: order.customer,
      carrier: "Royal Mail",
      trackingReference: "AA123456789GB",
      dispatchedAt: "2026-11-27T06:00:00.000Z",
    });

    expect(message.subject).toBe("Your Regi-Tech order has been dispatched — RT-26123456");
    expect(message.text).toContain("Carrier: Royal Mail");
    expect(message.text).toContain("Tracking reference: AA123456789GB");
    expect(message.html).toContain("AA123456789GB");
    expect(message.html).toContain('href="https://www.royalmail.com/portal/rm/track?trackNumber=AA123456789GB"');
    expect(message.text).toContain("Track your delivery: https://www.royalmail.com/portal/rm/track?trackNumber=AA123456789GB");
    expect(message.html).toContain("Postage label created on 27 Nov 2026 at 06:00");
    expect(message.text).toContain("Postage label created on 27 Nov 2026 at 06:00");
  });

  it("sends tracking details without claiming dispatch", () => {
    const message = buildTrackingMessage({
      reference: order.reference,
      customer: order.customer,
      carrier: "Royal Mail",
      trackingReference: "AA123456789GB",
    });
    expect(message.subject).toContain("Tracking details");
    expect(message.text).toContain("AA123456789GB");
    expect(message.text).not.toContain("has been dispatched");
    expect(message.html).toContain("accepted and scanned");
  });

  it("links a spaced Royal Mail reference but leaves invalid and other-carrier references plain", () => {
    const input = { reference: order.reference, customer: order.customer, carrier: "Royal Mail", trackingReference: "QM 4347 9518 1GB" };
    const linked = buildTrackingMessage(input);
    expect(linked.html).toContain('href="https://www.royalmail.com/portal/rm/track?trackNumber=QM434795181GB"');
    expect(buildTrackingMessage({ ...input, trackingReference: "wrong/number" }).html).not.toContain("royalmail.com/portal/rm/track");
    expect(buildTrackingMessage({ ...input, carrier: "Other courier" }).html).not.toContain("royalmail.com/portal/rm/track");
  });

  it("uses the customer address as Reply-To for a Contact alert", () => {
    const message = buildContactAlertMessage({
      id: "82cc2ee8-c9a3-495a-a52b-9a29270504b6",
      name: "Alex Rider",
      email: "alex@example.com",
      orderReference: "RT-26123456",
      message: "Please confirm the finish.",
      createdAt: "2026-11-27T05:30:00.000Z",
    });

    expect(message.to).toBe("info@regitech.co.uk");
    expect(message.replyTo).toBe("alex@example.com");
    expect(message.subject).toBe("Website enquiry — RT-26123456");
    expect(message.text).toContain("Please confirm the finish.");
  });

  it("returns the same Message-ID for the same deduplication key", () => {
    const first = messageIdForDeduplicationKey("order-confirmation:order-1");
    const second = messageIdForDeduplicationKey("order-confirmation:order-1");
    const other = messageIdForDeduplicationKey("order-confirmation:order-2");

    expect(first).toBe(second);
    expect(first).not.toBe(other);
    expect(first).toMatch(/^<[a-f0-9]{64}@regitech\.co\.uk>$/);
  });
});
