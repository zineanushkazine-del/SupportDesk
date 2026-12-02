jest.mock("../repositories/ticket.repository", () => ({
  createTicket: jest.fn(),
  getAllTickets: jest.fn(),
  getTicketById: jest.fn(),
  getTicketCategoryOptions: jest.fn(),
  patchTicket: jest.fn(),
  updateTicket: jest.fn(),
}));
jest.mock("../repositories/auth.repository", () => ({
  findUserById: jest.fn(),
}));

import {
  createTicket,
  getTicketCategoryOptions,
} from "../repositories/ticket.repository";
import { addTicket, TicketCategoryUnavailableError } from "./ticket.service";

const mockCreateTicket = jest.mocked(createTicket);
const mockGetTicketCategoryOptions = jest.mocked(getTicketCategoryOptions);

describe("addTicket category handling", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetTicketCategoryOptions.mockResolvedValue(["Billing"]);
    mockCreateTicket.mockResolvedValue({ id: "ticket-1" } as never);
  });

  it("connects a selected existing category when creating a ticket", async () => {
    await addTicket(
      {
        title: "Payment issue",
        description: "The payment failed.",
        priority: "P2",
        category: "Billing",
      },
      "customer-1"
    );

    expect(mockGetTicketCategoryOptions).toHaveBeenCalledTimes(1);
    expect(mockCreateTicket).toHaveBeenCalledWith({
      title: "Payment issue",
      description: "The payment failed.",
      priority: "P2",
      category: "Billing",
      customerId: "customer-1",
    });
  });

  it("rejects an unavailable category without creating a ticket", async () => {
    mockGetTicketCategoryOptions.mockResolvedValue([]);

    await expect(
      addTicket(
        {
          title: "Payment issue",
          description: "The payment failed.",
          category: "Billing",
        },
        "customer-1"
      )
    ).rejects.toBeInstanceOf(TicketCategoryUnavailableError);
    expect(mockCreateTicket).not.toHaveBeenCalled();
  });
});
