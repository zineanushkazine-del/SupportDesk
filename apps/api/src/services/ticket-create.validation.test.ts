import { validateTicketCategory } from "./ticket-create.validation";

describe("validateTicketCategory", () => {
  it("allows category to be omitted", () => {
    expect(validateTicketCategory(undefined)).toBeUndefined();
  });

  it("trims a supplied category", () => {
    expect(validateTicketCategory("  Billing ")).toBe("Billing");
  });

  it("rejects empty and oversized categories", () => {
    expect(() => validateTicketCategory("  ")).toThrow();
    expect(() => validateTicketCategory("x".repeat(101))).toThrow();
  });
});
