import { apiRequest, apiStreamRequest } from "../../../lib/api-client";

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

export interface TicketCustomer {
  id: string;
  name: string;
  email: string;
  role: "customer" | "agent" | "admin";
}

export interface TicketTag {
  id: string;
  name: string;
}

export interface TicketDetails extends Ticket {
  assignee: TicketAssignee | null;
  customer: TicketCustomer;
  tags: TicketTag[];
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
  customer: TicketCustomer;
  assignee: {
    id: string;
    name: string;
    email: string;
    role: "customer" | "agent" | "admin";
  } | null;
  tags: TicketTag[];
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
  category?: string;
}

export interface TicketCategorizationSuggestion {
  category: string | null;
  categoryOptions: string[];
  priority: TicketPriority;
  rationale: string;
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

export async function streamSuggestedReply(
  ticketId: string,
  onText: (text: string) => void,
  signal: AbortSignal
): Promise<void> {
  const response = await apiStreamRequest(
    `/tickets/${encodeURIComponent(ticketId)}/ai/suggest-reply`,
    { method: "POST", signal }
  );
  const reader = response.body?.getReader();

  if (!reader) {
    throw new Error("The reply service returned an empty stream.");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let eventName = "message";
  let dataLines: string[] = [];
  let completed = false;

  const dispatchEvent = () => {
    if (dataLines.length === 0) {
      eventName = "message";
      return;
    }

    let payload: { text?: unknown; message?: unknown };
    try {
      payload = JSON.parse(dataLines.join("\n")) as {
        text?: unknown;
        message?: unknown;
      };
    } catch {
      throw new Error("The reply service returned invalid event data.");
    }

    if (eventName === "delta") {
      if (typeof payload.text !== "string") {
        throw new Error("The reply service returned an invalid text update.");
      }
      onText(payload.text);
    } else if (eventName === "complete") {
      completed = true;
    } else if (eventName === "error") {
      throw new Error(
        typeof payload.message === "string"
          ? payload.message
          : "Unable to generate a reply draft right now."
      );
    }

    eventName = "message";
    dataLines = [];
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });

      let newlineIndex = buffer.indexOf("\n");
      while (newlineIndex >= 0) {
        const line = buffer.slice(0, newlineIndex).replace(/\r$/, "");
        buffer = buffer.slice(newlineIndex + 1);

        if (line === "") {
          dispatchEvent();
        } else if (!line.startsWith(":")) {
          const separatorIndex = line.indexOf(":");
          const field =
            separatorIndex < 0 ? line : line.slice(0, separatorIndex);
          let fieldValue =
            separatorIndex < 0 ? "" : line.slice(separatorIndex + 1);
          if (fieldValue.startsWith(" ")) {
            fieldValue = fieldValue.slice(1);
          }

          if (field === "event") {
            eventName = fieldValue;
          } else if (field === "data") {
            dataLines.push(fieldValue);
          }
        }

        newlineIndex = buffer.indexOf("\n");
      }

      if (done) {
        break;
      }
    }

    if (buffer.length > 0) {
      const line = buffer.replace(/\r$/, "");
      if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).replace(/^ /, ""));
      } else if (line.startsWith("event:")) {
        eventName = line.slice(6).replace(/^ /, "");
      }
    }
    dispatchEvent();

    if (!completed) {
      throw new Error("Reply generation was interrupted. Please try again.");
    }
  } finally {
    reader.releaseLock();
  }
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

export async function suggestTicketCategoryAndPriority(input: {
  title: string;
  description: string;
}): Promise<TicketCategorizationSuggestion> {
  const response = await apiRequest<
    ApiResponse<TicketCategorizationSuggestion>
  >("/tickets/ai/categorize-priority", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return response.data;
}