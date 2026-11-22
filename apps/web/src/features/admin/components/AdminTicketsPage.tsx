import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  type AdminUser,
  listAdminUsers,
} from "../api/admin.api";
import {
  listTickets,
  updateTicket,
  type TicketListItem,
  type TicketListOptions,
  type TicketListResult,
  type TicketPriority,
  type TicketStatus,
  type TicketUpdateInput,
} from "../../tickets/api/tickets.api";
import "./AdminTicketsPage.css";

type TicketDraft = {
  status: TicketStatus;
  priority: TicketPriority;
  assigneeId: string;
};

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

function formatStatus(status: TicketStatus) {
  return status.replaceAll("_", " ");
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export default function AdminTicketsPage() {
  const [filters, setFilters] = useState<TicketListOptions>(initialFilters);
  const [searchDraft, setSearchDraft] = useState("");
  const [response, setResponse] = useState<{
    key: string;
    result?: TicketListResult;
    error?: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  const [agents, setAgents] = useState<AdminUser[]>([]);
  const [agentsError, setAgentsError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, TicketDraft>>({});
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const requestKey = JSON.stringify({ filters, revision });
  const currentResponse =
    response?.key === requestKey ? response : null;
  const tickets = currentResponse?.result?.tickets ?? [];
  const total = currentResponse?.result?.total ?? 0;
  const loading = currentResponse === null;
  const error = currentResponse?.error ?? null;
  const totalPages = Math.max(1, Math.ceil(total / (filters.limit ?? 10)));

  useEffect(() => {
    let active = true;

    void listTickets(filters)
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
  }, [filters, requestKey]);

  useEffect(() => {
    let active = true;

    void listAdminUsers({ role: "agent", page: 1, limit: 100 })
      .then(({ users }) => {
        if (active) {
          setAgents(users);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setAgentsError(getErrorMessage(requestError));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters((current) => ({
      ...current,
      search: searchDraft.trim() || undefined,
      page: 1,
    }));
    setSaveMessage(null);
  };

  const handleClear = () => {
    setSearchDraft("");
    setFilters({ ...initialFilters });
    setSaveMessage(null);
  };

  const getDraft = (ticket: TicketListItem): TicketDraft =>
    drafts[ticket.id] ?? {
      status: ticket.status,
      priority: ticket.priority,
      assigneeId: ticket.assigneeId ?? "",
    };

  const updateDraft = (
    ticket: TicketListItem,
    updates: Partial<TicketDraft>
  ) => {
    setDrafts((current) => {
      const existing = current[ticket.id] ?? {
        status: ticket.status,
        priority: ticket.priority,
        assigneeId: ticket.assigneeId ?? "",
      };

      return {
        ...current,
        [ticket.id]: { ...existing, ...updates },
      };
    });
    setSaveMessage(null);
  };

  const saveTicket = async (ticket: TicketListItem) => {
    const draft = getDraft(ticket);
    const updates: TicketUpdateInput = {
      status: draft.status,
      priority: draft.priority,
      assigneeId: draft.assigneeId || null,
    };

    setSavingTicketId(ticket.id);
    setSaveError(null);
    setSaveMessage(null);

    try {
      await updateTicket(ticket.id, updates);
      setDrafts((current) => {
        const next = { ...current };
        delete next[ticket.id];
        return next;
      });
      setSaveMessage(`Ticket "${ticket.title}" updated.`);
      setRevision((current) => current + 1);
    } catch (requestError) {
      setSaveError(getErrorMessage(requestError));
    } finally {
      setSavingTicketId(null);
    }
  };

  return (
    <section className="admin-tickets-page" aria-labelledby="admin-tickets-title">
      <header className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">SUPPORT WORKSPACE</span>
          <h1 id="admin-tickets-title">All tickets</h1>
          <p>Search, review, prioritize, and assign support requests.</p>
        </div>
        <span className="admin-ticket-count">{total} tickets</span>
      </header>

      <form className="admin-ticket-filters" onSubmit={handleSearch}>
        <input
          type="search"
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search title or description..."
          aria-label="Search all tickets"
        />
        <select
          value={filters.status ?? ""}
          onChange={(event) =>
            setFilters((current) => ({
              ...current,
              status: (event.target.value || undefined) as
                | TicketStatus
                | undefined,
              page: 1,
            }))
          }
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {statuses.map((status) => (
            <option value={status} key={status}>
              {formatStatus(status)}
            </option>
          ))}
        </select>
        <select
          value={filters.priority ?? ""}
          onChange={(event) =>
            setFilters((current) => ({
              ...current,
              priority: (event.target.value || undefined) as
                | TicketPriority
                | undefined,
              page: 1,
            }))
          }
          aria-label="Filter by priority"
        >
          <option value="">All priorities</option>
          {priorities.map((priority) => (
            <option value={priority} key={priority}>
              {priority}
            </option>
          ))}
        </select>
        <select
          value={filters.assigneeId ?? ""}
          onChange={(event) =>
            setFilters((current) => ({
              ...current,
              assigneeId: event.target.value || undefined,
              page: 1,
            }))
          }
          aria-label="Filter by assigned support user"
        >
          <option value="">All assignees</option>
          <option value="unassigned">Unassigned</option>
          {agents.map((agent) => (
            <option value={agent.id} key={agent.id}>
              {agent.name}
            </option>
          ))}
        </select>
        <button type="submit">Search</button>
        <button
          type="button"
          className="admin-ticket-clear"
          onClick={handleClear}
        >
          Clear
        </button>
      </form>

      {agentsError && (
        <p className="admin-ticket-inline-error" role="alert">
          Could not load support users: {agentsError}
        </p>
      )}
      {saveError && (
        <p className="admin-ticket-inline-error" role="alert">
          {saveError}
        </p>
      )}
      {saveMessage && (
        <p className="admin-ticket-success" role="status">
          {saveMessage}
        </p>
      )}

      {loading ? (
        <p className="admin-ticket-message" role="status">
          Loading tickets...
        </p>
      ) : error ? (
        <div className="admin-ticket-message admin-ticket-inline-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setRevision((current) => current + 1)}>
            Try again
          </button>
        </div>
      ) : tickets.length === 0 ? (
        <div className="admin-ticket-message">
          No tickets match these filters.
        </div>
      ) : (
        <div className="admin-ticket-list">
          {tickets.map((ticket) => {
            const draft = getDraft(ticket);

            return (
              <article className="admin-ticket-card" key={ticket.id}>
                <header className="admin-ticket-card-header">
                  <div className="admin-ticket-title">
                    <h2>{ticket.title}</h2>
                    <span>{ticket.id}</span>
                  </div>
                  <Link
                    className="admin-ticket-details-link"
                    to={`/admin/tickets/${encodeURIComponent(ticket.id)}`}
                  >
                    Details &amp; conversation
                  </Link>
                </header>

                <p className="admin-ticket-description">{ticket.description}</p>

                <div className="admin-ticket-owner">
                  <span>
                    <strong>Customer</strong> {ticket.customer.name} ({ticket.customer.email})
                  </span>
                  <span>
                    <strong>Assigned</strong> {ticket.assignee?.name ?? "Unassigned"}
                  </span>
                </div>

                <div className="admin-ticket-controls">
                  <label>
                    Status
                    <select
                      value={draft.status}
                      onChange={(event) =>
                        updateDraft(ticket, {
                          status: event.target.value as TicketStatus,
                        })
                      }
                    >
                      {statuses.map((status) => (
                        <option value={status} key={status}>
                          {formatStatus(status)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Priority
                    <select
                      value={draft.priority}
                      onChange={(event) =>
                        updateDraft(ticket, {
                          priority: event.target.value as TicketPriority,
                        })
                      }
                    >
                      {priorities.map((priority) => (
                        <option value={priority} key={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Assignee
                    <select
                      value={draft.assigneeId}
                      onChange={(event) =>
                        updateDraft(ticket, { assigneeId: event.target.value })
                      }
                    >
                      <option value="">Unassigned</option>
                      {agents.map((agent) => (
                        <option value={agent.id} key={agent.id}>
                          {agent.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="admin-ticket-save"
                    onClick={() => void saveTicket(ticket)}
                    disabled={savingTicketId === ticket.id}
                  >
                    {savingTicketId === ticket.id ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loading && !error && tickets.length > 0 && (
        <nav className="admin-ticket-pagination" aria-label="Ticket pages">
          <button
            type="button"
            disabled={(filters.page ?? 1) <= 1}
            onClick={() =>
              setFilters((current) => ({
                ...current,
                page: Math.max(1, (current.page ?? 1) - 1),
              }))
            }
          >
            Previous
          </button>
          <span>
            Page {filters.page ?? 1} of {totalPages}
          </span>
          <button
            type="button"
            disabled={(filters.page ?? 1) >= totalPages}
            onClick={() =>
              setFilters((current) => ({
                ...current,
                page: (current.page ?? 1) + 1,
              }))
            }
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
