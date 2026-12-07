import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type {
  TicketListItem,
  TicketListOptions,
} from "../api/tickets.api";
import Button from "../../../components/ui/Button";
import Field from "../../../components/ui/Field";
import Badge from "../../../components/ui/Badge";
import Pagination from "../../../components/ui/Pagination";
import StatusMessage from "../../../components/ui/StatusMessage";
import Table, { type TableColumn } from "../../../components/ui/Table";
import "./TicketList.css";

interface TicketListProps {
  tickets: TicketListItem[];
  loading: boolean;
  error: string | null;
  filters: TicketListOptions;
  total: number;
  onRetry: () => void;
  onFiltersChange: (updates: Partial<TicketListOptions>) => void;
  compact?: boolean;
}

export default function TicketList({
  tickets,
  loading,
  error,
  filters,
  total,
  onRetry,
  onFiltersChange,
  compact = false,
}: TicketListProps) {
  const [search, setSearch] = useState(filters.search ?? "");

  const currentPage = filters.page ?? 1;
  const pageSize = filters.limit ?? 8;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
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
        <Link to={`/tickets/${encodeURIComponent(ticket.id)}`}>{ticket.title}</Link>
      ),
    },
    {
      key: "status",
      header: "Status & priority",
      render: (ticket) => (
        <div className="ticket-status-priority">
          <Badge kind="status" status={ticket.status} size="sm" />
          <Badge
            kind="priority"
            priority={ticket.priority}
            display="full"
            size="md"
          />
        </div>
      ),
    },
    {
      key: "updated",
      header: "Updated",
      render: (ticket) => new Date(ticket.updatedAt).toLocaleDateString(),
    },
  ];

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onFiltersChange({
      search: search.trim() || undefined,
      page: 1,
    });
  };

  const handleClear = () => {
    setSearch("");
    onFiltersChange({
      search: undefined,
      status: undefined,
      priority: undefined,
      page: 1,
    });
  };

  return (
    <section className="ticket-list-section">
      {!compact && (
        <div className="ticket-list-heading">
          <div>
            <h2>My Tickets</h2>
            <p>Search and manage your support requests.</p>
          </div>
          <span className="ticket-count">{total} tickets</span>
        </div>
      )}

      <form
        className="ticket-filters"
        role="search"
        aria-label="Search and filter tickets"
        onSubmit={handleSearch}
      >
        <Field
          id="ticket-search"
          label="Search tickets"
          labelHidden
          variant="filter"
          as="input"
          type="search"
          placeholder="Search tickets..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <Field
          id="ticket-status-filter"
          label="Filter by status"
          labelHidden
          as="select"
          variant="filter"
          value={filters.status ?? ""}
          onChange={(event) =>
            onFiltersChange({
              status: (event.target.value || undefined) as
                | TicketListItem["status"]
                | undefined,
              page: 1,
            })
          }
        >
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In progress</option>
          <option value="waiting_on_customer">Waiting on customer</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </Field>

        <Field
          id="ticket-priority-filter"
          label="Filter by priority"
          labelHidden
          as="select"
          variant="filter"
          value={filters.priority ?? ""}
          onChange={(event) =>
            onFiltersChange({
              priority: (event.target.value || undefined) as
                | TicketListItem["priority"]
                | undefined,
              page: 1,
            })
          }
        >
          <option value="">All priorities</option>
          <option value="P1">P1 - Urgent</option>
          <option value="P2">P2 - High</option>
          <option value="P3">P3 - Normal</option>
          <option value="P4">P4 - Low</option>
        </Field>

        <Button type="submit" variant="primary" size="sm">Search</Button>
        <Button type="button" variant="secondary" size="sm" className="ticket-clear-button" onClick={handleClear}>
          Clear
        </Button>
      </form>

      {loading ? (
        <StatusMessage variant="loading" as="p">
          Loading your tickets...
        </StatusMessage>
      ) : error ? (
        <StatusMessage variant="error" className="ticket-list-empty">
          <p>{error}</p>
          <Button type="button" variant="ghost" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </StatusMessage>
      ) : tickets.length === 0 ? (
        <StatusMessage variant="empty" className="ticket-list-empty">
          <h3>No tickets found</h3>
          <p>Try changing your search or filters.</p>
        </StatusMessage>
      ) : compact ? (
        <Table
          caption="My recent tickets"
          rows={tickets}
          columns={columns}
          getRowKey={(ticket) => ticket.id}
          emptyMessage="No tickets match these filters."
          className="ticket-list-compact-table"
        />
      ) : (
        <>
          <div className="ticket-list">
            {tickets.map((ticket) => (
              <Link
                className="ticket-list-card"
                key={ticket.id}
                to={`/tickets/${encodeURIComponent(ticket.id)}`}
                aria-label={`View ticket: ${ticket.title}`}
              >
                <div>
                  <h3>{ticket.title}</h3>
                  <Badge kind="priority" priority={ticket.priority} />
                  <p>
                    Created:{" "}
                    {new Date(ticket.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <Badge kind="status" status={ticket.status} />
              </Link>
            ))}
          </div>

          <Pagination
            className="ticket-pagination"
            ariaLabel="Ticket pages"
            currentPage={currentPage}
            totalPages={totalPages}
            disabled={loading}
            onPageChange={(page) => onFiltersChange({ page })}
          />
        </>
      )}
    </section>
  );
}