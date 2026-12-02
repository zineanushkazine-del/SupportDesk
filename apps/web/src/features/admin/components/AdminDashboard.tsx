import { Link } from "react-router-dom";
import { useTicketDashboard } from "../../tickets/hooks/useTicketDashboard";
import TicketAnalytics from "../../tickets/components/TicketAnalytics";
import Button from "../../../components/ui/Button";
import Badge from "../../../components/ui/Badge";
import Table, { type TableColumn } from "../../../components/ui/Table";
import type { TicketListItem } from "../../tickets/api/tickets.api";
import "./AdminDashboard.css";

const ticketStats = [
  { key: "total", label: "Total Tickets" },
  { key: "open", label: "Open Tickets" },
  { key: "inProgress", label: "In Progress" },
  { key: "resolved", label: "Resolved" },
] as const;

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
      <Link to={`/admin/tickets/${encodeURIComponent(ticket.id)}`}>{ticket.title}</Link>
    ),
  },
  {
    key: "customer",
    header: "Customer",
    render: (ticket) => ticket.customer.name,
  },
  {
    key: "status",
    header: "Status",
    render: (ticket) => <Badge kind="status" status={ticket.status} size="sm" />,
  },
  {
    key: "updated",
    header: "Updated",
    render: (ticket) => new Date(ticket.updatedAt).toLocaleDateString(),
  },
];

export default function AdminDashboard() {
  const { data, loading, error, refresh } = useTicketDashboard();
  const recentTickets = (data?.recentTickets ?? []).slice(0, 5);

  return (
    <section className="admin-dashboard-page" aria-labelledby="admin-dashboard-title">
      <header className="workspace-welcome admin-welcome">
        <div>
          <h1 id="admin-dashboard-title">Welcome back, Admin!</h1>
          <p>Here’s an overview of your support operations.</p>
        </div>
      </header>

      {error && (
        <div className="admin-page-error" role="alert">
          <span>{error}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => void refresh()}>
            Try again
          </Button>
        </div>
      )}

      <div className="admin-ticket-stats" aria-busy={loading}>
        {ticketStats.map((stat) => (
          <article className="admin-stat-card" key={stat.key}>
            <span className="admin-stat-label">{stat.label}</span>
            <strong>{loading && !data ? "—" : data?.totals[stat.key] ?? "—"}</strong>
          </article>
        ))}
      </div>

      {data && (
        <TicketAnalytics
          admin
          totals={data.totals}
          tickets={data.analyticsTickets}
          totalTicketCount={data.totals.total}
        />
      )}

      <section className="admin-dashboard-bottom">
        <section className="admin-dashboard-panel" aria-labelledby="admin-activity-title">
          <div className="admin-dashboard-panel-heading">
            <div>
              <h2 id="admin-activity-title">Recent Ticket Activity</h2>
              <p>Latest changes across your support queue.</p>
            </div>
          </div>
          {loading && !data ? (
            <p className="admin-dashboard-empty">Loading recent ticket activity...</p>
          ) : recentTickets.length > 0 ? (
            <ol className="admin-activity-list">
              {recentTickets.map((ticket) => (
                <li key={ticket.id}>
                  <span className={`activity-marker activity-${ticket.status}`} aria-hidden="true" />
                  <div>
                    <Link to={`/admin/tickets/${encodeURIComponent(ticket.id)}`}>{ticket.title}</Link>
                    <span>{ticket.customer.name} · {ticket.status.replaceAll("_", " ")}</span>
                  </div>
                  <time dateTime={ticket.updatedAt}>{new Date(ticket.updatedAt).toLocaleDateString()}</time>
                </li>
              ))}
            </ol>
          ) : (
            <p className="admin-dashboard-empty">No recent ticket activity.</p>
          )}
        </section>

        <section className="admin-dashboard-panel" aria-labelledby="admin-recent-tickets-title">
          <div className="admin-dashboard-panel-heading">
            <div>
              <h2 id="admin-recent-tickets-title">Recent Tickets</h2>
              <p>Recently updated support requests.</p>
            </div>
            <Link className="dashboard-view-all" to="/admin/tickets">View All <span aria-hidden="true">→</span></Link>
          </div>
          <Table
            caption="Recent tickets"
            rows={recentTickets}
            columns={ticketColumns}
            getRowKey={(ticket) => ticket.id}
            emptyMessage={loading ? "Loading recent tickets..." : "No tickets available."}
            className="admin-recent-ticket-table"
          />
        </section>
      </section>

      <section className="admin-dashboard-actions" aria-label="Admin tools">
        <Link className="admin-action-card" to="/admin/tickets">
          <span className="admin-action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none"><path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v10a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17V7A2.5 2.5 0 0 1 6 4.5Z" stroke="currentColor" strokeWidth="1.7" /><path d="M8 9h8M8 13h8M8 17h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          </span>
          <span><strong>Manage tickets</strong><small>Search, review, assign, and update tickets.</small></span>
          <span className="admin-action-arrow" aria-hidden="true">→</span>
        </Link>
        <Link className="admin-action-card" to="/admin/users">
          <span className="admin-action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.7" /><path d="M4.5 20c.5-3.5 3.4-5.5 7.5-5.5s7 2 7.5 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          </span>
          <span><strong>Manage users</strong><small>Review user accounts and update roles.</small></span>
          <span className="admin-action-arrow" aria-hidden="true">→</span>
        </Link>
      </section>
    </section>
  );
}
