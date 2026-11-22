import { Link } from "react-router-dom";
import { useTicketDashboard } from "../../tickets/hooks/useTicketDashboard";
import "./AdminDashboard.css";

const ticketStats = [
  { key: "total", label: "Total tickets", description: "All support requests" },
  { key: "open", label: "Open", description: "Waiting for support" },
  { key: "inProgress", label: "In progress", description: "Currently being handled" },
  { key: "resolved", label: "Resolved", description: "Completed requests" },
] as const;

export default function AdminDashboard() {
  const { data, loading, error, refresh } = useTicketDashboard();

  return (
    <section className="admin-dashboard-page" aria-labelledby="admin-dashboard-title">
      <header className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">SUPPORT OVERVIEW</span>
          <h1 id="admin-dashboard-title">Admin dashboard</h1>
          <p>Monitor ticket activity and manage your support workspace.</p>
        </div>
      </header>

      {error && (
        <div className="admin-page-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      )}

      <div className="admin-ticket-stats">
        {ticketStats.map((stat) => (
          <article className={`admin-stat-card admin-stat-${stat.key}`} key={stat.key}>
            <span className="admin-stat-label">{stat.label}</span>
            {loading && !data ? (
              <span className="admin-stat-loading" role="status">
                Loading
              </span>
            ) : (
              <strong>{data?.totals[stat.key] ?? "—"}</strong>
            )}
            <span className="admin-stat-description">{stat.description}</span>
          </article>
        ))}
      </div>

      <section className="admin-dashboard-actions" aria-label="Admin tools">
        <Link className="admin-action-card" to="/admin/tickets">
          <span className="admin-action-icon" aria-hidden="true">T</span>
          <span>
            <strong>Manage tickets</strong>
            <small>Search, review, and assign support requests.</small>
          </span>
          <span className="admin-action-arrow" aria-hidden="true">→</span>
        </Link>
        <Link className="admin-action-card" to="/admin/users">
          <span className="admin-action-icon" aria-hidden="true">U</span>
          <span>
            <strong>Manage users</strong>
            <small>Review user accounts and update names or roles.</small>
          </span>
          <span className="admin-action-arrow" aria-hidden="true">→</span>
        </Link>
      </section>
    </section>
  );
}
