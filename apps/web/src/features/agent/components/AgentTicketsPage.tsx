import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Field from "../../../components/ui/Field";
import Pagination from "../../../components/ui/Pagination";
import StatusMessage from "../../../components/ui/StatusMessage";
import Table, { type TableColumn } from "../../../components/ui/Table";
import type {
  TicketListItem,
  TicketListOptions,
  TicketListResult,
  TicketPriority,
  TicketSortBy,
  TicketStatus,
} from "../../tickets/api/tickets.api";
import { listTickets } from "../../tickets/api/tickets.api";
import "./AgentTicketsPage.css";

const initialFilters: TicketListOptions = {
  page: 1,
  limit: 10,
  sortBy: "updatedAt",
  sortOrder: "desc",
};

const statuses: TicketStatus[] = [
  "open",
  "in_progress",
  "waiting_on_customer",
  "resolved",
  "closed",
];
const priorities: TicketPriority[] = ["P1", "P2", "P3", "P4"];
const sortFields: Array<{ value: TicketSortBy; label: string }> = [
  { value: "updatedAt", label: "Last Updated" },
  { value: "createdAt", label: "Created Date" },
  { value: "priority", label: "Priority" },
  { value: "status", label: "Status" },
];

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to load tickets.";
}

function formatStatus(status: TicketStatus) {
  return status.replaceAll("_", " ");
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString();
}

export default function AgentTicketsPage({
  userId,
  assignedOnly,
}: {
  userId: string;
  assignedOnly: boolean;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  const [filters, setFilters] = useState<TicketListOptions>(() => ({
    ...initialFilters,
    ...(initialSearch.trim() ? { search: initialSearch.trim() } : {}),
  }));
  const [searchDraft, setSearchDraft] = useState(initialSearch);
  const [response, setResponse] = useState<{
    key: string;
    result?: TicketListResult;
    error?: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);

  const requestKey = JSON.stringify({
    filters,
    revision,
    userId,
    assignedOnly,
  });
  const currentResponse =
    response?.key === requestKey ? response : null;
  const tickets = currentResponse?.result?.tickets ?? [];
  const total = currentResponse?.result?.total ?? 0;
  const loading = currentResponse === null;
  const error = currentResponse?.error ?? null;
  const totalPages = Math.max(1, Math.ceil(total / (filters.limit ?? 10)));
  const title = assignedOnly ? "My Assigned Tickets" : "All Accessible Tickets";

  useEffect(() => {
    let active = true;
    const requestOptions: TicketListOptions = {
      ...filters,
      assigneeId: assignedOnly ? userId : undefined,
    };

    void listTickets(requestOptions)
      .then((result) => {
        if (active) {
          setResponse({ key: requestKey, result });
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setResponse({ key: requestKey, error: getErrorMessage(requestError) });
        }
      });

    return () => {
      active = false;
    };
  }, [assignedOnly, filters, requestKey, userId]);

  const updateFilters = (updates: Partial<TicketListOptions>) => {
    setFilters((current) => ({
      ...current,
      ...updates,
      ...(updates.page === undefined ? { page: 1 } : {}),
    }));
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateFilters({ search: searchDraft.trim() || undefined, page: 1 });
  };

  const handleClear = () => {
    setSearchDraft("");
    setSearchParams({}, { replace: true });
    setFilters({ ...initialFilters });
  };

  const columns: TableColumn<TicketListItem>[] = [
    {
      key: "id",
      header: "Ticket ID",
      render: (ticket) => ticket.id,
    },
    {
      key: "subject",
      header: "Subject",
      rowHeader: true,
      render: (ticket) => (
        <Link
          to={`/agent/tickets/${encodeURIComponent(ticket.id)}`}
          state={{ returnTo: assignedOnly ? "/agent/tickets" : "/agent/all-tickets" }}
        >
          {ticket.title}
        </Link>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (ticket) => (
        <span className="agent-customer-cell">
          <strong>{ticket.customer.name}</strong>
          <small>{ticket.customer.email}</small>
        </span>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (ticket) =>
        ticket.tags.length > 0
          ? ticket.tags.map((tag) => tag.name).join(", ")
          : "—",
    },
    {
      key: "priority",
      header: "Priority",
      render: (ticket) => (
        <Badge kind="priority" priority={ticket.priority} display="full" size="sm" />
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (ticket) => <Badge kind="status" status={ticket.status} size="sm" />,
    },
    {
      key: "created",
      header: "Created Date",
      render: (ticket) => formatDate(ticket.createdAt),
    },
    {
      key: "updated",
      header: "Last Updated",
      render: (ticket) => formatDate(ticket.updatedAt),
    },
  ];

  return (
    <section className="agent-tickets-page" aria-labelledby="agent-tickets-title">
      <header className="admin-page-heading">
        <div>
          <span className="agent-eyebrow">SUPPORT WORKSPACE</span>
          <h1 id="agent-tickets-title">{title}</h1>
          <p>
            {assignedOnly
              ? "Review and manage tickets assigned to you."
              : "Search and review tickets available to the support team."}
          </p>
        </div>
        <span className="admin-ticket-count">{total} tickets</span>
      </header>

      <form className="agent-ticket-filters" onSubmit={handleSearch}>
        <Field
          id="agent-ticket-search"
          label="Search tickets"
          labelHidden
          variant="filter"
          as="input"
          type="search"
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search title or description..."
        />
        <Field
          id="agent-ticket-status-filter"
          label="Filter by status"
          labelHidden
          as="select"
          variant="filter"
          value={filters.status ?? ""}
          onChange={(event) =>
            updateFilters({
              status: (event.target.value || undefined) as TicketStatus | undefined,
            })
          }
        >
          <option value="">All statuses</option>
          {statuses.map((status) => (
            <option value={status} key={status}>
              {formatStatus(status)}
            </option>
          ))}
        </Field>
        <Field
          id="agent-ticket-priority-filter"
          label="Filter by priority"
          labelHidden
          as="select"
          variant="filter"
          value={filters.priority ?? ""}
          onChange={(event) =>
            updateFilters({
              priority: (event.target.value || undefined) as TicketPriority | undefined,
            })
          }
        >
          <option value="">All priorities</option>
          {priorities.map((priority) => (
            <option value={priority} key={priority}>
              {priority}
            </option>
          ))}
        </Field>
        <Field
          id="agent-ticket-sort"
          label="Sort by"
          labelHidden
          as="select"
          variant="filter"
          value={filters.sortBy ?? "updatedAt"}
          onChange={(event) =>
            updateFilters({ sortBy: event.target.value as TicketSortBy })
          }
        >
          {sortFields.map((field) => (
            <option value={field.value} key={field.value}>
              {field.label}
            </option>
          ))}
        </Field>
        <Field
          id="agent-ticket-sort-order"
          label="Sort direction"
          labelHidden
          as="select"
          variant="filter"
          value={filters.sortOrder ?? "desc"}
          onChange={(event) =>
            updateFilters({ sortOrder: event.target.value as "asc" | "desc" })
          }
        >
          <option value="desc">Newest first</option>
          <option value="asc">Oldest first</option>
        </Field>
        <Button type="submit" variant="primary" size="sm">
          Search
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={handleClear}>
          Clear
        </Button>
      </form>

      {loading ? (
        <StatusMessage variant="loading" as="p" className="agent-ticket-message">
          Loading tickets...
        </StatusMessage>
      ) : error ? (
        <StatusMessage variant="error" className="agent-ticket-message">
          <span>{error}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setRevision((current) => current + 1)}
          >
            Try again
          </Button>
        </StatusMessage>
      ) : tickets.length === 0 ? (
        <StatusMessage variant="empty" className="agent-ticket-message">
          No tickets match these filters.
        </StatusMessage>
      ) : (
        <Table
          caption={title}
          rows={tickets}
          columns={columns}
          getRowKey={(ticket) => ticket.id}
          emptyMessage="No tickets match these filters."
          className="agent-ticket-table"
        />
      )}

      {!loading && !error && tickets.length > 0 && (
        <Pagination
          className="agent-ticket-pagination"
          ariaLabel="Agent ticket pages"
          currentPage={filters.page ?? 1}
          totalPages={totalPages}
          disabled={loading}
          onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
        />
      )}
    </section>
  );
}
