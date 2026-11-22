import { TicketPriority, TicketStatus } from "@prisma/client";
import { validateTicketPatch } from "./ticket-update.validation";

describe("validateTicketPatch", () => {
  it("accepts ticket status, priority, and assignment updates", () => {
    expect(
      validateTicketPatch({
        status: TicketStatus.in_progress,
        priority: TicketPriority.P1,
        assigneeId: "agent-1",
      })
    ).toEqual({
      status: TicketStatus.in_progress,
      priority: TicketPriority.P1,
      assigneeId: "agent-1",
    });
  });

  it("allows clearing an assignment", () => {
    expect(validateTicketPatch({ assigneeId: null })).toEqual({
      assigneeId: null,
    });
  });

  it("rejects empty updates, invalid values, and unknown fields", () => {
    expect(() => validateTicketPatch({})).toThrow();
    expect(() => validateTicketPatch({ status: "new" })).toThrow();
    expect(() => validateTicketPatch({ assigneeId: "" })).toThrow();
    expect(() =>
      validateTicketPatch({ passwordHash: "not-a-ticket-field" })
    ).toThrow();
  });
});
