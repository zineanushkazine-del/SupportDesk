import { apiRequest } from "../../../lib/api-client";

export type TicketStatus =
  | "open"
  | "in_progress"
  | "waiting_on_customer"
  | "resolved"
  | "closed";

export type TicketPriority = "P1" | "P2" | "P3" | "P4";

export type TicketSortBy =
  | "createdAt"
  | "updatedAt"
  | "priority"
  | "status";

export interface Ticket {
  id: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  createdAt: string;
  updatedAt: string;
  customerId: string;
  assigneeId: string | null;
}

export interface TicketAssignee {
  id: string;
  name: string;
  role: "customer" | "agent" | "admin";
}

export interface TicketDetails extends Ticket {
  assignee: TicketAssignee | null;
}

export interface TicketCommentAuthor {
  id: string;
  name: string;
  email: string;
  role: "customer" | "agent" | "admin";
}

export interface TicketComment {
  id: string;
  content: string;
  createdAt: string;
  ticketId: string;
  authorId: string;
  author: TicketCommentAuthor;
}

export interface TicketListItem extends Ticket {
  customer: {
    id: string;
    name: string;
    email: string;
    role: "customer" | "agent" | "admin";
  };
  assignee: {
    id: string;
    name: string;
    email: string;
    role: "customer" | "agent" | "admin";
  } | null;
  tags: { id: string; name: string }[];
}

interface ApiResponse<T> {
  data: T;
  error: null;
  meta: { total: number } | null;
}

export interface TicketListResult {
  tickets: TicketListItem[];
  total: number;
}

export interface TicketListOptions {
  page?: number;
  limit?: number;
  status?: TicketStatus;
  priority?: TicketPriority;
  assigneeId?: string;
  search?: string;
  sortBy?: TicketSortBy;
  sortOrder?: "asc" | "desc";
}

export interface CreateTicketInput {
  title: string;
  description: string;
  priority: TicketPriority;
}

export interface TicketUpdateInput {
  status?: TicketStatus;
  priority?: TicketPriority;
  assigneeId?: string | null;
}

export async function listTickets(
  options: TicketListOptions = {}
): Promise<TicketListResult> {
  const query = new URLSearchParams({
    page: String(options.page ?? 1),
    limit: String(options.limit ?? 10),
    sortBy: options.sortBy ?? "updatedAt",
    sortOrder: options.sortOrder ?? "desc",
  });

  if (options.status) {
    query.set("status", options.status);
  }

  if (options.priority) {
    query.set("priority", options.priority);
  }

  if (options.assigneeId) {
    query.set("assigneeId", options.assigneeId);
  }

  if (options.search?.trim()) {
    query.set("search", options.search.trim());
  }

  const response = await apiRequest<ApiResponse<TicketListItem[]>>(
    `/tickets?${query.toString()}`
  );

  if (!response.meta) {
    throw new Error("The ticket service returned an invalid response.");
  }

  return {
    tickets: response.data,
    total: response.meta.total,
  };
}

export async function getTicketById(id: string): Promise<TicketDetails> {
  const response = await apiRequest<ApiResponse<TicketDetails>>(
    `/tickets/${encodeURIComponent(id)}`
  );

  return response.data;
}

export async function getTicketComments(
  ticketId: string
): Promise<TicketComment[]> {
  const response = await apiRequest<ApiResponse<TicketComment[]>>(
    `/tickets/${encodeURIComponent(ticketId)}/comments`
  );

  return response.data;
}

export async function addTicketComment(
  ticketId: string,
  content: string
): Promise<TicketComment> {
  const response = await apiRequest<ApiResponse<TicketComment>>(
    `/tickets/${encodeURIComponent(ticketId)}/comments`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    }
  );

  return response.data;
}

export async function updateTicket(
  id: string,
  updates: TicketUpdateInput
): Promise<Ticket> {
  const response = await apiRequest<ApiResponse<Ticket>>(
    `/tickets/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(updates),
    }
  );

  return response.data;
}

export async function createTicket(
  input: CreateTicketInput
): Promise<Ticket> {
  const response = await apiRequest<ApiResponse<Ticket>>("/tickets", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return response.data;
}