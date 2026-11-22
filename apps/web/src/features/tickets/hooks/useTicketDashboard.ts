import { useCallback, useEffect, useState } from "react";
import {
  createTicket as postTicket,
  listTickets,
  type CreateTicketInput,
  type Ticket,
  type TicketListOptions,
  type TicketListResult,
} from "../api/tickets.api";

export interface TicketDashboardData {
  totals: {
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
  };
  recentTickets: TicketListResult["tickets"];
  filteredTotal: number;
}

const initialFilters: TicketListOptions = {
  page: 1,
  limit: 8,
  sortBy: "updatedAt",
  sortOrder: "desc",
};

async function fetchDashboardData(
  filters: TicketListOptions
): Promise<TicketDashboardData> {
  const [
    allTickets,
    openTickets,
    inProgressTickets,
    resolvedTickets,
    filteredTickets,
  ] = await Promise.all([
    listTickets({ limit: 1 }),
    listTickets({ status: "open", limit: 1 }),
    listTickets({ status: "in_progress", limit: 1 }),
    listTickets({ status: "resolved", limit: 1 }),
    listTickets(filters),
  ]);

  return {
    totals: {
      total: allTickets.total,
      open: openTickets.total,
      inProgress: inProgressTickets.total,
      resolved: resolvedTickets.total,
    },
    recentTickets: filteredTickets.tickets,
    filteredTotal: filteredTickets.total,
  };
}

export function useTicketDashboard() {
  const [data, setData] = useState<TicketDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] =
    useState<TicketListOptions>(initialFilters);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const dashboardData = await fetchDashboardData(filters);
      setData(dashboardData);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load ticket information."
      );
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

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
      await refresh();
      return ticket;
    },
    [refresh]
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