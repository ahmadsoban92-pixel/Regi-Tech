import { describe, expect, it } from "vitest";
import { contactSubmissionSchema } from "@/lib/contactSchemas";

describe("contactSubmissionSchema", () => {
  it("normalizes email and order references", () => {
    const result = contactSubmissionSchema.parse({
      name: "  Alex Rider  ",
      email: "  ALEX@EXAMPLE.COM ",
      reference: " rt-26123456 ",
      message: " Please call me. ",
      website: "",
    });
    expect(result).toMatchObject({ name: "Alex Rider", email: "alex@example.com", reference: "RT-26123456", message: "Please call me." });
  });

  it("retains a filled honeypot so the API can absorb bot submissions", () => {
    const result = contactSubmissionSchema.parse({ name: "Alex", email: "alex@example.com", reference: "", message: "Hello", website: "spam.example" });
    expect(result.website).toBe("spam.example");
  });

  it("catches the misspelled Hotmail address that misdirected a reply", () => {
    const values = { name: "Alex", email: "alex@hotmai.com", reference: "", message: "Hello", website: "" };
    const invalid = contactSubmissionSchema.safeParse(values);
    expect(invalid.success).toBe(false);
    if (!invalid.success) expect(invalid.error.flatten().fieldErrors.email?.[0]).toContain("@hotmail.com");
    expect(contactSubmissionSchema.safeParse({ ...values, email: "alex@hotmail.com" }).success).toBe(true);
  });
});
