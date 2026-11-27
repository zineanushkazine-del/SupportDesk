import { categorizePriorityRequestSchema } from "./categorize-priority.validation";

describe("categorizePriorityRequestSchema", () => {
  it("trims and accepts a ticket title and description", () => {
    expect(
      categorizePriorityRequestSchema.parse({
        title: "  Login issue ",
        description: "  Cannot sign in. ",
      })
    ).toEqual({
      title: "Login issue",
      description: "Cannot sign in.",
    });
  });

  it("rejects missing, empty, oversized, and unexpected input fields", () => {
    expect(
      categorizePriorityRequestSchema.safeParse({
        description: "Ticket details",
      }).success
    ).toBe(false);
    expect(
      categorizePriorityRequestSchema.safeParse({
        title: " ",
        description: "Ticket details",
      }).success
    ).toBe(false);
    expect(
      categorizePriorityRequestSchema.safeParse({
        title: "Title",
        description: "x".repeat(20_001),
      }).success
    ).toBe(false);
    expect(
      categorizePriorityRequestSchema.safeParse({
        title: "Title",
        description: "Ticket details",
        priority: "P1",
      }).success
    ).toBe(false);
  });
});
