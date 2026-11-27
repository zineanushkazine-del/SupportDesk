import {
  getAllTickets,
  getTicketById,
  createTicket,
  updateTicket,
  patchTicket,
  getTicketCategoryOptions,
} from "../repositories/ticket.repository";
import { findUserById } from "../repositories/auth.repository";
import { TicketQuery } from "./ticket-query.validation";
import { TicketPatchInput } from "./ticket-update.validation";

type UserRole = "customer" | "agent" | "admin";

export class TicketCategoryUnavailableError extends Error {
  constructor() {
    super("Ticket category is not available");
    this.name = "TicketCategoryUnavailableError";
  }
}

export const fetchAllTickets = async (
  userId: string,
  role: UserRole,
  query: TicketQuery
) => {
  return await getAllTickets(userId, role, query);
};

export const fetchTicketById = (
  id: string,
  userId: string,
  role: UserRole
) => {
  return getTicketById(id, userId, role);
};

export const addTicket = async (
  data: {
    title: string;
    description: string;
    priority?: "P1" | "P2" | "P3" | "P4";
    category?: string;
  },
  customerId: string
) => {
  if (
    data.category !== undefined &&
    !(await getTicketCategoryOptions()).includes(data.category)
  ) {
    throw new TicketCategoryUnavailableError();
  }

  return await createTicket({
    ...data,
    customerId,
  });
};

export const editTicket = async (
  id: string,
  data: {
    title: string;
    description: string;
    priority: "P1" | "P2" | "P3" | "P4";
    status: "open" | "in_progress" | "waiting_on_customer" | "resolved" | "closed";
  },
  userId: string,
  role: UserRole
) => {
  return await updateTicket(id, data, userId, role);
};

export const partiallyUpdateTicket = async (
  id: string,
  data: TicketPatchInput,
  userId: string,
  role: UserRole
) => {
  if (data.assigneeId) {
    const assignee = await findUserById(data.assigneeId);
    if (!assignee || assignee.role !== "agent") {
      return null;
    }
  }

  return await patchTicket(id, data, userId, role);
};