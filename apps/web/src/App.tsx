import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams,
  Link,
} from "react-router-dom";
import { useAuth } from "./features/auth/hooks/useAuth";
import LoginForm from "./features/auth/components/LoginForm";
import RegisterForm from "./features/auth/components/RegisterForm";
import TicketDetails from "./features/tickets/components/TicketDetails";
import AdminLayout from "./features/admin/components/AdminLayout";
import AdminDashboard from "./features/admin/components/AdminDashboard";
import AdminTicketsPage from "./features/admin/components/AdminTicketsPage";
import AdminUsersPage from "./features/admin/components/AdminUsersPage";
import type { AdminUser } from "./features/admin/api/admin.api";
import {
  type CreateTicketInput,
  type Ticket,
  type TicketStatus,
} from "./features/tickets/api/tickets.api";
import { useTicketDashboard } from "./features/tickets/hooks/useTicketDashboard";
import TicketList from "./features/tickets/components/TicketList";
import "./App.css";

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <path d="M7 8.5A3.5 3.5 0 0 1 10.5 5h11A3.5 3.5 0 0 1 25 8.5v9a3.5 3.5 0 0 1-3.5 3.5h-5.8L10 26v-5h-.5A3.5 3.5 0 0 1 6 17.5v-9A3.5 3.5 0 0 1 9.5 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11 12h10M11 16h6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}

interface DashboardUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

function formatStatus(status: TicketStatus) {
  return status.replaceAll("_", " ");
}

function formatActivityDate(date: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function getUserInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function CreateTicketDialog({
  onClose,
  onSubmit,
  onCreated,
}: {
  onClose: () => void;
  onSubmit: (input: CreateTicketInput) => Promise<Ticket>;
  onCreated: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<CreateTicketInput["priority"]>("P3");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({ title, description, priority });
      onCreated();
      dialogRef.current?.close();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to create your ticket. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="ticket-dialog"
      aria-labelledby="create-ticket-title"
      onClose={() => {
        if (!dialogRef.current?.open) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          dialogRef.current?.close();
        }
      }}
    >
      <div className="ticket-dialog-header">
        <div>
          <span className="dialog-eyebrow">SUPPORT REQUEST</span>
          <h2 id="create-ticket-title">Create a new ticket</h2>
          <p>Tell us what you need help with and our team will take it from here.</p>
        </div>
        <button className="dialog-close" type="button" onClick={() => dialogRef.current?.close()} aria-label="Close dialog">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        </button>
      </div>
      <form className="ticket-form" onSubmit={handleSubmit}>
        <label htmlFor="ticket-title">Subject</label>
        <input
          id="ticket-title"
          autoFocus
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="A short summary of your issue"
        />
        <label htmlFor="ticket-description">How can we help?</label>
        <textarea
          id="ticket-description"
          required
          rows={5}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Share the details our team should know..."
        />
        <label htmlFor="ticket-priority">Priority</label>
        <select id="ticket-priority" value={priority} onChange={(event) => setPriority(event.target.value as CreateTicketInput["priority"])}>
          <option value="P4">Low</option>
          <option value="P3">Normal</option>
          <option value="P2">High</option>
          <option value="P1">Urgent</option>
        </select>
        {error && <p className="ticket-form-error" role="alert">{error}</p>}
        <div className="ticket-form-actions">
          <button type="button" className="secondary-button" onClick={() => dialogRef.current?.close()} disabled={submitting}>Cancel</button>
          <button type="submit" className="dashboard-primary-button" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit ticket"}
            {!submitting && <span aria-hidden="true">→</span>}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function Dashboard({ user, logout }: { user: DashboardUser; logout: () => void }) {
  const [ticketDialogOpen, setTicketDialogOpen] = useState(false);
  const [ticketCreated, setTicketCreated] = useState(false);
 const {
  data,
  loading,
  error,
  filters,
  updateFilters,
  refresh,
  submitTicket,
} = useTicketDashboard();

  const activities = (data?.recentTickets ?? [])
    .flatMap((ticket) => {
      const entries = [{
        key: `${ticket.id}-created`,
        ticket,
        action: "Ticket created",
        date: ticket.createdAt,
      }];

      if (new Date(ticket.updatedAt).getTime() > new Date(ticket.createdAt).getTime()) {
        entries.push({
          key: `${ticket.id}-updated`,
          ticket,
          action: "Ticket updated",
          date: ticket.updatedAt,
        });
      }

      return entries;
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <Link className="brand-lockup dashboard-brand" to="/dashboard">
          <BrandMark />
          <span>SupportDesk</span>
        </Link>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="side-nav" aria-label="Dashboard navigation">
          <a className="side-nav-link active" href="#overview" aria-current="page">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" /></svg>
            Overview
          </a>
          <a className="side-nav-link" href="#recent-activity">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /><path d="M4.5 4.8V9h4.2M12 7.5V12l3 1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
            My tickets
          </a>
          <a className="side-nav-link" href="#account">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.7" /><path d="M4.5 20c.5-3.5 3.4-5.5 7.5-5.5s7 2 7.5 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            My account
          </a>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help-icon" aria-hidden="true">?</div>
          <div><strong>Need a hand?</strong><span>Your support team is here to help.</span></div>
        </div>
        <button type="button" onClick={logout} className="sidebar-logout-button">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M8 3.5H4.5v13H8M11.5 6.5 15 10l-3.5 3.5M7.5 10H15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Log out
        </button>
      </aside>

      <div className="dashboard-main">
        <header className="dashboard-header">
          <div className="mobile-dashboard-brand"><BrandMark /><span>SupportDesk</span></div>
          <span className="header-context">Customer workspace</span>
          <div className="header-spacer" />
          <div className="user-chip">
            <span className="avatar" aria-hidden="true">{getUserInitials(user.name)}</span>
            <span className="user-chip-copy"><span className="user-chip-name">{user.name}</span><span className="user-chip-role">{user.role}</span></span>
          </div>
          <button type="button" onClick={logout} className="logout-button">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M8 3.5H4.5v13H8M11.5 6.5 15 10l-3.5 3.5M7.5 10H15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Log out
          </button>
        </header>

        <main className="dashboard-content" id="overview">
          <section className="welcome-card" aria-labelledby="welcome-title">
            <div className="welcome-card-copy">
              <span className="welcome-pill"><span /> SUPPORT, SIMPLIFIED</span>
              <h2 id="welcome-title">Welcome back, {user.name}!</h2>
              <p>Stay on top of your requests and get help whenever you need it.</p>
              <p>Every request has a dedicated place. Create a ticket and our support team will be in touch.</p>
              <button type="button" className="dashboard-primary-button welcome-create-button" onClick={() => setTicketDialogOpen(true)}>
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                Create new ticket
              </button>
            </div>
            <div className="welcome-art" aria-hidden="true">
              <svg className="welcome-illustration" viewBox="0 0 360 260" fill="none">
                <circle cx="187" cy="130" r="115" fill="white" fillOpacity=".08" />
                <circle cx="187" cy="130" r="88" stroke="white" strokeOpacity=".2" />
                <rect x="76" y="39" width="207" height="154" rx="17" fill="#fff" fillOpacity=".96" />
                <rect x="88" y="51" width="183" height="130" rx="10" fill="#F2ECFC" />
                <path d="M88 61a10 10 0 0 1 10-10h163a10 10 0 0 1 10 10v12H88V61Z" fill="#E9DDFB" />
                <circle cx="101" cy="62" r="3" fill="#8955E9" fillOpacity=".75" />
                <circle cx="112" cy="62" r="3" fill="#8955E9" fillOpacity=".45" />
                <circle cx="123" cy="62" r="3" fill="#8955E9" fillOpacity=".28" />
                <circle cx="152" cy="112" r="26" fill="#DCCAF6" />
                <path d="M137 111c0-10 6-17 15-17s15 7 15 17v4h-30v-4Z" fill="#6D3CCB" />
                <circle cx="152" cy="109" r="9" fill="#F8F3FF" />
                <path d="M125 151c3-16 13-24 27-24s24 8 27 24v8h-54v-8Z" fill="#8955E9" />
                <path d="M136 101a16 16 0 0 1 32 0" stroke="#5425A8" strokeWidth="4" strokeLinecap="round" />
                <rect x="132" y="99" width="5" height="13" rx="2.5" fill="#5425A8" />
                <rect x="167" y="99" width="5" height="13" rx="2.5" fill="#5425A8" />
                <rect x="194" y="91" width="62" height="10" rx="5" fill="#fff" />
                <rect x="194" y="108" width="49" height="7" rx="3.5" fill="#D7C6F0" />
                <rect x="194" y="121" width="56" height="7" rx="3.5" fill="#D7C6F0" />
                <rect x="194" y="140" width="47" height="21" rx="7" fill="#6D3CCB" />
                <path d="M65 193h229l-18 17H83l-18-17Z" fill="#E9DDFB" />
                <path d="M65 193h229" stroke="white" strokeOpacity=".7" strokeWidth="2" />
                <rect x="144" y="198" width="70" height="4" rx="2" fill="#C5ADEB" />
                <path d="m306 65 4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9Z" fill="#DCCAF6" />
                <circle cx="66" cy="127" r="7" fill="#DCCAF6" />
                <circle cx="303" cy="163" r="5" fill="#fff" fillOpacity=".8" />
              </svg>
            </div>
          </section>

          <section className="ticket-stats-section" aria-labelledby="ticket-stats-title" aria-busy={loading}>
            <div className="section-heading">
              <div><h2 id="ticket-stats-title">Your tickets</h2><p>A live snapshot of your support requests.</p></div>
              <a href="#recent-activity" className="section-text-link">View recent activity <span aria-hidden="true">→</span></a>
            </div>
            {error && (
              <div className="dashboard-error" role="alert">
                <span>{error}</span>
                <button type="button" onClick={() => void refresh()}>Try again</button>
              </div>
            )}
            <div className="ticket-stats-grid">
              {[
                { label: "Total tickets", value: data?.totals.total, kind: "total", icon: <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v10a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17V7A2.5 2.5 0 0 1 6 4.5Z" stroke="currentColor" strokeWidth="1.7" /><path d="M8 9h8M8 13h8M8 17h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg> },
                { label: "Open tickets", value: data?.totals.open, kind: "open", icon: <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.7" /><path d="M12 7.5V12l3 2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg> },
                { label: "In progress", value: data?.totals.inProgress, kind: "progress", icon: <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 16.5h3l2.2-8 3.6 10 2.2-7H20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> },
                { label: "Resolved tickets", value: data?.totals.resolved, kind: "resolved", icon: <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.5 19 6v5.3c0 4.2-2.9 7.7-7 9.2-4.1-1.5-7-5-7-9.2V6l7-2.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg> },
              ].map((stat) => (
                <article className={`ticket-stat-card stat-${stat.kind}`} key={stat.kind}>
                  <span className="ticket-stat-icon">{stat.icon}</span>
                  <span className="ticket-stat-label">{stat.label}</span>
                  {loading && !data ? (
                    <span className="stat-skeleton" aria-label="Loading ticket count" />
                  ) : (
                    <strong>{stat.value ?? "—"}</strong>
                  )}
                  <span className="ticket-stat-caption">{stat.kind === "total" ? "Across your account" : "Current status"}</span>
                </article>
              ))}
            </div>
          </section>
          <section className="ticket-list-section" id="my-tickets">
 <TicketList
  tickets={data?.recentTickets ?? []}
  loading={loading}
  error={error}
  filters={filters}
  total={data?.filteredTotal ?? 0}
  onRetry={() => void refresh()}
  onFiltersChange={updateFilters}
/>
</section>

          <section className="dashboard-lower-grid">
            <section className="activity-panel" id="recent-activity" aria-labelledby="activity-title" aria-busy={loading}>
              <div className="panel-heading">
                <div><span className="panel-eyebrow">LATEST UPDATES</span><h2 id="activity-title">Recent activity</h2><p>Updates from your support requests.</p></div>
                <span className="panel-heading-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /><path d="M4.5 4.8V9h4.2M12 7.5V12l3 1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
              </div>
              {loading && !data ? (
                <p className="activity-message">Loading your latest ticket activity…</p>
              ) : activities.length > 0 ? (
                <ol className="activity-timeline">
                  {activities.map((activity) => (
                    <li className="activity-item" key={activity.key}>
                      <span className={`activity-marker activity-${activity.ticket.status}`} aria-hidden="true" />
                      <div className="activity-body">
                        <div className="activity-title-row"><strong>{activity.action}</strong><time dateTime={activity.date}>{formatActivityDate(activity.date)}</time></div>
                        <p>{activity.ticket.title}</p>
                        <div className="activity-meta">
                          <span className={`ticket-status status-${activity.ticket.status}`}>{formatStatus(activity.ticket.status)}</span>
                          <span>Priority {activity.ticket.priority}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="activity-empty">
                  <span className="empty-ticket-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none"><path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v10a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17V7A2.5 2.5 0 0 1 6 4.5Z" stroke="currentColor" strokeWidth="1.7" /><path d="M8 9h8M8 13h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
                  </span>
                  <strong>{data?.totals.total === 0 ? "No tickets yet." : "No recent activity"}</strong>
                  <p>{data?.totals.total === 0 ? "Create a support ticket and updates will show up here." : "Your recent ticket updates will appear here."}</p>
                  {data?.totals.total === 0 && (
                    <button type="button" className="dashboard-primary-button" onClick={() => setTicketDialogOpen(true)}>
                      Create a ticket
                    </button>
                  )}
                </div>
              )}
            </section>

            <div className="dashboard-side-column">
              <section className="profile-card" id="account" aria-labelledby="profile-title">
                <span className="profile-avatar" aria-hidden="true">{getUserInitials(user.name)}</span>
                <div className="profile-details">
                  <span className="panel-eyebrow">YOUR PROFILE</span>
                  <h2 id="profile-title">{user.name}</h2>
                  <p>{user.email}</p>
                </div>
                <span className="profile-role">{user.role}</span>
              </section>
              <aside className="quick-actions-panel" aria-labelledby="quick-actions-title">
                <span className="panel-eyebrow">GET THINGS DONE</span>
                <h2 id="quick-actions-title">Quick actions</h2>
                <p>Jump straight to what you need.</p>
                <button type="button" className="quick-action-card" onClick={() => setTicketDialogOpen(true)}>
                  <span className="quick-action-icon quick-icon-blue" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></span>
                  <span><strong>Create a ticket</strong><small>Get help from our team</small></span>
                  <span className="quick-action-arrow" aria-hidden="true">→</span>
                </button>
                <a className="quick-action-card" href="#recent-activity">
                  <span className="quick-action-icon quick-icon-teal" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v10a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17V7A2.5 2.5 0 0 1 6 4.5Z" stroke="currentColor" strokeWidth="1.7" /><path d="M8 9h8M8 13h8M8 17h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg></span>
                  <span><strong>View my tickets</strong><small>See your latest requests</small></span>
                  <span className="quick-action-arrow" aria-hidden="true">→</span>
                </a>
                <div className="support-note">
                  <span aria-hidden="true">i</span>
                  <p>Need help? Create a ticket and our team will follow up with you.</p>
                </div>
              </aside>
            </div>
          </section>

          <footer className="dashboard-footer">Made for better support experiences.</footer>
        </main>
      </div>
      {ticketCreated && <div className="ticket-success" role="status">Your ticket was submitted successfully.</div>}
      {ticketDialogOpen && (
        <CreateTicketDialog
          onClose={() => setTicketDialogOpen(false)}
          onSubmit={submitTicket}
          onCreated={() => {
            setTicketCreated(true);
            setTicketDialogOpen(false);
          }}
        />
      )}
    </div>
  );
}

function CustomerTicketDetailsRoute({
  user,
}: {
  user: DashboardUser;
}) {
  const { ticketId } = useParams<{ ticketId: string }>();

  if (user.role === "admin") {
    return (
      <Navigate
        to={`/admin/tickets/${encodeURIComponent(ticketId ?? "")}`}
        replace
      />
    );
  }

  return <TicketDetails />;
}

function AuthPages() {
  const {
    user,
    loading,
    error,
    login,
    register,
    logout,
    updateCurrentUser,
  } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (email: string, password: string) => {
    const result = await login(email, password);
    navigate(result.user.role === "admin" ? "/admin" : "/dashboard");
  };

  const handleRegister = async (
    name: string,
    email: string,
    password: string
  ) => {
    await register(name, email, password);
    navigate("/login");
  };

  if (loading) {
    return <main className="loading-screen" aria-live="polite"><span className="loading-mark"><BrandMark /></span><span>Getting your workspace ready...</span></main>;
  }

  const userHome = user?.role === "admin" ? "/admin" : "/dashboard";

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={user ? userHome : "/login"} replace />}
      />

      <Route
        path="/login"
        element={
          user ? (
            <Navigate to={userHome} replace />
          ) : (
            <LoginForm
              onSubmit={handleLogin}
              loading={loading}
              error={error}
            />
          )
        }
      />

      <Route
        path="/register"
        element={
          user ? (
            <Navigate to={userHome} replace />
          ) : (
            <RegisterForm
              onSubmit={handleRegister}
              loading={loading}
              error={error}
            />
          )
        }
      />

      <Route
        path="/dashboard"
        element={
          user && user.role !== "admin" ? (
            <Dashboard user={user} logout={logout} />
          ) : user ? (
            <Navigate to="/admin" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/tickets/:ticketId"
        element={
          user ? (
            <CustomerTicketDetailsRoute user={user} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/admin"
        element={
          user?.role === "admin" ? (
            <AdminLayout user={user} logout={logout} />
          ) : user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="tickets" element={<AdminTicketsPage />} />
        <Route
          path="tickets/:ticketId"
          element={<TicketDetails adminMode />}
        />
        <Route
          path="users"
          element={
            user ? (
              <AdminUsersPage
                currentUserId={user.id}
                onCurrentUserUpdated={(updatedUser: AdminUser) =>
                  updateCurrentUser(updatedUser)
                }
              />
            ) : null
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return <AuthPages />;
}