import { describe, expect, it } from "vitest";
import { orderItemDetails, savedPriceLines } from "./orderReceiptDetails";

describe("saved order receipt details", () => {
  it("lists the exact choices and stored price lines without current catalogue pricing", () => {
    expect(orderItemDetails({
      size: "5×7″", innerBorder: "Black", outerBorder: "None", logo: "Triumph",
      useType: "show", sloganMode: "custom", sloganText: "Ride with passion", sloganFont: "Rebel",
      fixing: "adhesive-kit", countryFlag: "none",
    })).toEqual([
      "Size: 5×7″", "Inner border: Black", "Outer border: None", "Logo: Triumph",
      "Slogan: “Ride with passion” (Rebel)", "Fixings: Adhesive Fixing Kit Included",
    ]);
    expect(savedPriceLines([{ label: "Base price", amountPence: 1499 }, { label: "Border", amountPence: 200 }]))
      .toEqual([{ label: "Base price", amountPence: 1499 }, { label: "Border", amountPence: 200 }]);
  });
});
