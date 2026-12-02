import { useCallback, useEffect, useState } from "react";
import {
  createTicket as postTicket,
  listTickets,
  type CreateTicketInput,
  type Ticket,
  type TicketListOptions,
  type TicketListResult,
  type TicketPriority,
} from "../api/tickets.api";

export interface TicketDashboardData {
  totals: {
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    waiting: number;
    closed: number;
  };
  priorityTotals?: Record<TicketPriority, number>;
  recentTickets: TicketListResult["tickets"];
  analyticsTickets: TicketListResult["tickets"];
  filteredTotal: number;
}

const initialFilters: TicketListOptions = {
  page: 1,
  limit: 8,
  sortBy: "updatedAt",
  sortOrder: "desc",
};

async function fetchDashboardData(
  filters: TicketListOptions,
  assigneeId?: string
): Promise<TicketDashboardData> {
  const scope = assigneeId ? { assigneeId } : {};
  const listScopedTickets = (options: TicketListOptions) =>
    listTickets({ ...options, ...scope });

  const [
    allTickets,
    openTickets,
    inProgressTickets,
    resolvedTickets,
    waitingTickets,
    closedTickets,
    filteredTickets,
    analyticsTickets,
    priorityResults,
  ] = await Promise.all([
    listScopedTickets({ limit: 1 }),
    listScopedTickets({ status: "open", limit: 1 }),
    listScopedTickets({ status: "in_progress", limit: 1 }),
    listScopedTickets({ status: "resolved", limit: 1 }),
    listScopedTickets({ status: "waiting_on_customer", limit: 1 }),
    listScopedTickets({ status: "closed", limit: 1 }),
    listScopedTickets(filters),
    listScopedTickets({ page: 1, limit: 100, sortBy: "createdAt", sortOrder: "desc" }),
    assigneeId
      ? Promise.all([
          listScopedTickets({ priority: "P1", limit: 1 }),
          listScopedTickets({ priority: "P2", limit: 1 }),
          listScopedTickets({ priority: "P3", limit: 1 }),
          listScopedTickets({ priority: "P4", limit: 1 }),
        ])
      : Promise.resolve(null),
  ]);

  return {
    totals: {
      total: allTickets.total,
      open: openTickets.total,
      inProgress: inProgressTickets.total,
      resolved: resolvedTickets.total,
      waiting: waitingTickets.total,
      closed: closedTickets.total,
    },
    ...(priorityResults && {
      priorityTotals: {
        P1: priorityResults[0].total,
        P2: priorityResults[1].total,
        P3: priorityResults[2].total,
        P4: priorityResults[3].total,
      },
    }),
    recentTickets: filteredTickets.tickets,
    analyticsTickets: analyticsTickets.tickets,
    filteredTotal: filteredTickets.total,
  };
}

export function useTicketDashboard(assigneeId?: string) {
  const [response, setResponse] = useState<{
    key: string;
    data?: TicketDashboardData;
    error?: string;
  } | null>(null);
  const [filters, setFilters] =
    useState<TicketListOptions>(initialFilters);
  const [revision, setRevision] = useState(0);

  const requestKey = JSON.stringify({ assigneeId, filters, revision });
  const currentResponse = response?.key === requestKey ? response : null;
  const data = currentResponse?.data ?? null;
  const loading = currentResponse === null;
  const error = currentResponse?.error ?? null;

  useEffect(() => {
    let active = true;

    void fetchDashboardData(filters, assigneeId)
      .then((dashboardData) => {
        if (active) {
          setResponse({ key: requestKey, data: dashboardData });
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setResponse({
            key: requestKey,
            error:
              requestError instanceof Error
                ? requestError.message
                : "Unable to load ticket information.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [assigneeId, filters, requestKey]);

  const refresh = useCallback(async () => {
    setRevision((current) => current + 1);
  }, []);

  const updateFilters = useCallback(
    (updates: Partial<TicketListOptions>) => {
      setFilters((current) => ({
        ...current,
        ...updates,
        ...(updates.page === undefined ? { page: 1 } : {}),
      }));
    },
    []
  );

  const submitTicket = useCallback(
    async (input: CreateTicketInput): Promise<Ticket> => {
      const ticket = await postTicket(input);
      setRevision((current) => current + 1);
      return ticket;
    },
    []
  );

  return {
    data,
    loading,
    error,
    filters,
    updateFilters,
    refresh,
    submitTicket,
  };
}