import { describe, expect, it } from "vitest";

import { initialAdminActionState } from "@/lib/adminActionState";

describe("admin action state", () => {
  it("provides the shared idle state outside server action modules", () => {
    expect(initialAdminActionState).toEqual({ success: false, message: "" });
  });
});
