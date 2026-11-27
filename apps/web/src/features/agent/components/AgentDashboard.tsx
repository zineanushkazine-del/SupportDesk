import { Link, useNavigate } from "react-router-dom";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import StatusMessage from "../../../components/ui/StatusMessage";
import Table, { type TableColumn } from "../../../components/ui/Table";
import TicketAnalytics from "../../tickets/components/TicketAnalytics";
import type { TicketListItem } from "../../tickets/api/tickets.api";
import { useTicketDashboard } from "../../tickets/hooks/useTicketDashboard";
import type { AuthUser } from "../../auth/api/auth.api";
import "./AgentDashboard.css";

const ticketColumns: TableColumn<TicketListItem>[] = [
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
      <Link to={`/agent/tickets/${encodeURIComponent(ticket.id)}`}>
        {ticket.title}
      </Link>
    ),
  },
  {
    key: "customer",
    header: "Customer",
    render: (ticket) => ticket.customer.name,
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
    key: "updated",
    header: "Last Updated",
    render: (ticket) => new Date(ticket.updatedAt).toLocaleDateString(),
  },
];

function formatStatus(status: TicketListItem["status"]) {
  return status.replaceAll("_", " ");
}

export default function AgentDashboard({ user }: { user: AuthUser }) {
  const { data, loading, error, refresh } = useTicketDashboard(user.id);
  const navigate = useNavigate();
  const recentTickets = (data?.recentTickets ?? []).slice(0, 5);
  const stats = [
    { key: "assigned", label: "Assigned Tickets", value: data?.totals.total },
    { key: "open", label: "Open Tickets", value: data?.totals.open },
    { key: "in-progress", label: "In Progress", value: data?.totals.inProgress },
    { key: "resolved", label: "Resolved Tickets", value: data?.totals.resolved },
  ];

  return (
    <section
      className="admin-dashboard-page agent-dashboard-page"
      aria-labelledby="agent-dashboard-title"
    >
      <header className="workspace-welcome admin-welcome">
        <div>
          <h1 id="agent-dashboard-title">Welcome back, {user.name}</h1>
          <p>Here’s an overview of your assigned support tickets.</p>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => {
            navigate("/agent/tickets");
          }}
        >
          My Assigned Tickets
        </Button>
      </header>

      {error && (
        <div className="admin-page-error" role="alert">
          <span>{error}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => void refresh()}>
            Try again
          </Button>
        </div>
      )}

      <section className="admin-ticket-stats" aria-label="Assigned ticket totals" aria-busy={loading}>
        {stats.map((stat) => (
          <article className="admin-stat-card" key={stat.key}>
            <span className="admin-stat-label">{stat.label}</span>
            <strong>{loading && !data ? "—" : stat.value ?? "—"}</strong>
          </article>
        ))}
      </section>

      {data && (
        <TicketAnalytics
          agent
          totals={data.totals}
          tickets={data.analyticsTickets}
          totalTicketCount={data.totals.total}
          priorityTotals={data.priorityTotals}
        />
      )}

      <section className="admin-dashboard-bottom agent-dashboard-bottom">
        <section className="admin-dashboard-panel" aria-labelledby="agent-activity-title">
          <div className="admin-dashboard-panel-heading">
            <div>
              <h2 id="agent-activity-title">Recent Ticket Activity</h2>
              <p>Latest updates on your assigned tickets.</p>
            </div>
          </div>
          {loading && !data ? (
            <StatusMessage variant="loading" as="p" className="admin-dashboard-empty">
              Loading recent activity...
            </StatusMessage>
          ) : recentTickets.length > 0 ? (
            <ol className="admin-activity-list">
              {recentTickets.map((ticket) => (
                <li key={ticket.id}>
                  <span
                    className={`activity-marker activity-${ticket.status}`}
                    aria-hidden="true"
                  />
                  <div>
                    <Link to={`/agent/tickets/${encodeURIComponent(ticket.id)}`}>
                      {ticket.title}
                    </Link>
                    <span>Current status: {formatStatus(ticket.status)}</span>
                  </div>
                  <time dateTime={ticket.updatedAt}>
                    {new Date(ticket.updatedAt).toLocaleDateString()}
                  </time>
                </li>
              ))}
            </ol>
          ) : (
            <StatusMessage variant="empty" as="p" className="admin-dashboard-empty">
              No recent activity on assigned tickets.
            </StatusMessage>
          )}
        </section>

        <section className="admin-dashboard-panel" aria-labelledby="agent-recent-tickets-title">
          <div className="admin-dashboard-panel-heading">
            <div>
              <h2 id="agent-recent-tickets-title">Recent Assigned Tickets</h2>
              <p>Your most recently updated assignments.</p>
            </div>
            <Link className="dashboard-view-all" to="/agent/tickets">
              View All <span aria-hidden="true">→</span>
            </Link>
          </div>
          <Table
            caption="Recent assigned tickets"
            rows={recentTickets}
            columns={ticketColumns}
            getRowKey={(ticket) => ticket.id}
            emptyMessage={loading ? "Loading assigned tickets..." : "No assigned tickets."}
            className="agent-recent-ticket-table"
          />
        </section>
      </section>
    </section>
  );
}
