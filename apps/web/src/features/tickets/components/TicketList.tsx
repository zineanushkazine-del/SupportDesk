import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type {
  Ticket,
  TicketListOptions,
} from "../api/tickets.api";
import "./TicketList.css";

interface TicketListProps {
  tickets: Ticket[];
  loading: boolean;
  error: string | null;
  filters: TicketListOptions;
  total: number;
  onRetry: () => void;
  onFiltersChange: (updates: Partial<TicketListOptions>) => void;
}

function formatStatus(status: Ticket["status"]) {
  return status.replaceAll("_", " ");
}

export default function TicketList({
  tickets,
  loading,
  error,
  filters,
  total,
  onRetry,
  onFiltersChange,
}: TicketListProps) {
  const [search, setSearch] = useState(filters.search ?? "");

  const currentPage = filters.page ?? 1;
  const pageSize = filters.limit ?? 8;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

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
      <div className="ticket-list-heading">
        <div>
          <h2>My Tickets</h2>
          <p>Search and manage your support requests.</p>
        </div>
        <span className="ticket-count">{total} tickets</span>
      </div>

      <form className="ticket-filters" onSubmit={handleSearch}>
        <input
          type="search"
          placeholder="Search tickets..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search tickets"
        />

        <select
          value={filters.status ?? ""}
          onChange={(event) =>
            onFiltersChange({
              status: (event.target.value || undefined) as
                | Ticket["status"]
                | undefined,
              page: 1,
            })
          }
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In progress</option>
          <option value="waiting_on_customer">Waiting on customer</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>

        <select
          value={filters.priority ?? ""}
          onChange={(event) =>
            onFiltersChange({
              priority: (event.target.value || undefined) as
                | Ticket["priority"]
                | undefined,
              page: 1,
            })
          }
          aria-label="Filter by priority"
        >
          <option value="">All priorities</option>
          <option value="P1">P1 - Urgent</option>
          <option value="P2">P2 - High</option>
          <option value="P3">P3 - Normal</option>
          <option value="P4">P4 - Low</option>
        </select>

        <button type="submit">Search</button>
        <button type="button" className="ticket-clear-button" onClick={handleClear}>
          Clear
        </button>
      </form>

      {loading ? (
        <p role="status">Loading your tickets...</p>
      ) : error ? (
        <div role="alert" className="ticket-list-empty">
          <p>{error}</p>
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : tickets.length === 0 ? (
        <div className="ticket-list-empty">
          <h3>No tickets found</h3>
          <p>Try changing your search or filters.</p>
        </div>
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
                  <span className={`ticket-priority priority-${ticket.priority.toLowerCase()}`}>
                    {ticket.priority}
                  </span>
                  <p>
                    Created:{" "}
                    {new Date(ticket.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <span className={`ticket-status status-${ticket.status}`}>
                  {formatStatus(ticket.status)}
                </span>
              </Link>
            ))}
          </div>

          <div className="ticket-pagination">
            <button
              type="button"
              disabled={currentPage <= 1 || loading}
              onClick={() => onFiltersChange({ page: currentPage - 1 })}
            >
              Previous
            </button>

            <span>
              Page {currentPage} of {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage >= totalPages || loading}
              onClick={() => onFiltersChange({ page: currentPage + 1 })}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}