import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams,
  Link,
  useLocation,
} from "react-router-dom";
import { useAuth } from "./features/auth/hooks/useAuth";
import LoginForm from "./features/auth/components/LoginForm";
import RegisterForm from "./features/auth/components/RegisterForm";
import TicketDetails from "./features/tickets/components/TicketDetails";
import AdminLayout from "./features/admin/components/AdminLayout";
import AdminDashboard from "./features/admin/components/AdminDashboard";
import AdminTicketsPage from "./features/admin/components/AdminTicketsPage";
import AdminUsersPage from "./features/admin/components/AdminUsersPage";
import AgentLayout from "./features/agent/components/AgentLayout";
import AgentDashboard from "./features/agent/components/AgentDashboard";
import AgentTicketsPage from "./features/agent/components/AgentTicketsPage";
import type { AdminUser } from "./features/admin/api/admin.api";
import type { AuthUser } from "./features/auth/api/auth.api";
import {
  suggestTicketCategoryAndPriority,
  type CreateTicketInput,
  type Ticket,
  type TicketCategorizationSuggestion,
} from "./features/tickets/api/tickets.api";
import { useTicketDashboard } from "./features/tickets/hooks/useTicketDashboard";
import TicketList from "./features/tickets/components/TicketList";
import TicketAnalytics from "./features/tickets/components/TicketAnalytics";
import Button from "./components/ui/Button";
import Field from "./components/ui/Field";
import Modal from "./components/ui/Modal";
import "./App.css";
import "./DashboardRedesign.css";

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

function getUserHome(role: AuthUser["role"] | undefined) {
  if (role === "admin") {
    return "/admin";
  }
  if (role === "agent") {
    return "/agent";
  }
  return "/dashboard";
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
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<CreateTicketInput["priority"]>("P3");
  const [category, setCategory] = useState("");
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
  const [categorizationSuggestion, setCategorizationSuggestion] =
    useState<TicketCategorizationSuggestion | null>(null);
  const [categorizationLoading, setCategorizationLoading] = useState(false);
  const [categorizationError, setCategorizationError] = useState<string | null>(
    null
  );
  const [categorizationMessage, setCategorizationMessage] = useState<
    string | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearCategorizationResult = () => {
    setCategorizationSuggestion(null);
    setCategorizationError(null);
    setCategorizationMessage(null);
  };

  const handleCategorization = async () => {
    if (
      !title.trim() ||
      !description.trim() ||
      categorizationLoading ||
      submitting
    ) {
      return;
    }

    setCategorizationLoading(true);
    clearCategorizationResult();

    try {
      const suggestion = await suggestTicketCategoryAndPriority({
        title,
        description,
      });
      setCategoryOptions(suggestion.categoryOptions);
      setCategorizationSuggestion(suggestion);
    } catch (requestError) {
      setCategorizationError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to suggest a category and priority. Please try again."
      );
    } finally {
      setCategorizationLoading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (!trimmedTitle || !trimmedDescription) {
      setError("Please enter both a subject and description.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        title: trimmedTitle,
        description: trimmedDescription,
        priority,
        ...(category ? { category } : {}),
      });
      onCreated();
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
    <Modal
      open
      onClose={onClose}
      titleId="create-ticket-title"
      descriptionId="create-ticket-description"
      className="ticket-dialog"
    >
      <div className="ticket-dialog-header">
        <div>
          <span className="dialog-eyebrow">SUPPORT REQUEST</span>
          <h2 id="create-ticket-title">Create a new ticket</h2>
          <p id="create-ticket-description">Tell us what you need help with and our team will take it from here.</p>
        </div>
        <Button className="dialog-close" variant="secondary" size="sm" iconOnly type="button" onClick={onClose} aria-label="Close dialog">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        </Button>
      </div>
      <form className="ticket-form" onSubmit={handleSubmit}>
        <Field
          id="ticket-title"
          label="Subject"
          variant="default"
          type="text"
          autoFocus
          required
          maxLength={200}
          value={title}
          disabled={submitting || categorizationLoading}
          onChange={(event) => {
            setTitle(event.target.value);
            clearCategorizationResult();
          }}
          placeholder="A short summary of your issue"
          aria-describedby={error ? "ticket-form-error" : undefined}
        />
        <Field
          id="ticket-description"
          label="How can we help?"
          as="textarea"
          variant="default"
          required
          rows={5}
          value={description}
          disabled={submitting || categorizationLoading}
          onChange={(event) => {
            setDescription(event.target.value);
            clearCategorizationResult();
          }}
          placeholder="Share the details our team should know..."
          aria-describedby={error ? "ticket-form-error" : undefined}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="ticket-ai-suggest-button"
          loading={categorizationLoading}
          loadingLabel="Suggesting..."
          disabled={
            submitting || categorizationLoading || !title.trim() || !description.trim()
          }
          onClick={() => void handleCategorization()}
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="m10 2 1.65 5.35L17 9l-5.35 1.65L10 16l-1.65-5.35L3 9l5.35-1.65L10 2Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="m16 13 .8 2.2L19 16l-2.2.8L16 19l-.8-2.2L13 16l2.2-.8L16 13Z"
              fill="currentColor"
            />
          </svg>
          Suggest Category &amp; Priority with AI
        </Button>
        {categorizationLoading && (
          <p className="ticket-ai-status" role="status" aria-live="polite">
            Analyzing the ticket details...
          </p>
        )}
        {categorizationError && (
          <p className="ticket-form-error" role="alert">
            {categorizationError}
          </p>
        )}
        {categorizationSuggestion && (
          <section
            className="ticket-ai-suggestion"
            aria-labelledby="ticket-ai-suggestion-title"
          >
            <h3 id="ticket-ai-suggestion-title">AI suggestions</h3>
            <dl>
              <div>
                <dt>Category</dt>
                <dd>
                  {categorizationSuggestion.category ??
                    "No matching category available"}
                </dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>
                  {categorizationSuggestion.priority} -{" "}
                  {{
                    P1: "Urgent",
                    P2: "High",
                    P3: "Normal",
                    P4: "Low",
                  }[categorizationSuggestion.priority]}
                </dd>
              </div>
            </dl>
            <p>{categorizationSuggestion.rationale}</p>
            {categoryOptions.length === 0 && (
              <p className="ticket-ai-empty">
                No ticket categories are configured. You can still apply the
                priority suggestion.
              </p>
            )}
            <div className="ticket-ai-actions">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setCategory(categorizationSuggestion.category ?? "");
                  setPriority(categorizationSuggestion.priority);
                  setCategorizationSuggestion(null);
                  setCategorizationMessage(
                    "Suggestions applied. Review the form before submitting."
                  );
                }}
              >
                Apply suggestions
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setCategorizationSuggestion(null);
                  setCategorizationMessage("Suggestions dismissed.");
                }}
              >
                Dismiss
              </Button>
            </div>
          </section>
        )}
        {categorizationMessage && (
          <p className="ticket-ai-status" role="status">
            {categorizationMessage}
          </p>
        )}
        {categoryOptions.length > 0 && (
          <Field
            id="ticket-category"
            label="Category"
            as="select"
            variant="default"
            value={category}
            disabled={submitting || categorizationLoading}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">No category</option>
            {categoryOptions.map((option) => (
              <option value={option} key={option}>
                {option}
              </option>
            ))}
          </Field>
        )}
        <Field
          id="ticket-priority"
          label="Priority"
          as="select"
          variant="default"
          value={priority}
          disabled={submitting || categorizationLoading}
          onChange={(event) => setPriority(event.target.value as CreateTicketInput["priority"])}
          aria-describedby={error ? "ticket-form-error" : undefined}
        >
          <option value="P4">Low</option>
          <option value="P3">Normal</option>
          <option value="P2">High</option>
          <option value="P1">Urgent</option>
        </Field>
        {error && <p id="ticket-form-error" className="ticket-form-error" role="alert">{error}</p>}
        <div className="ticket-form-actions">
          <Button type="button" variant="secondary" size="sm" className="secondary-button" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button type="submit" variant="primary" size="sm" className="dashboard-primary-button" loading={submitting} loadingLabel="Submitting...">
            Submit ticket
            <span aria-hidden="true">→</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Dashboard({ user, logout }: { user: DashboardUser; logout: () => void }) {
  const [ticketDialogOpen, setTicketDialogOpen] = useState(false);
  const [ticketCreated, setTicketCreated] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobileSidebar, setIsMobileSidebar] = useState(false);
  const [search, setSearch] = useState("");
  const wasMobileSidebarOpen = useRef(false);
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
    .map((ticket) => ({
      ticket,
      action: ticket.createdAt === ticket.updatedAt ? "Ticket created" : "Ticket updated",
      status: ticket.status.replaceAll("_", " "),
      date: ticket.updatedAt,
    }))
    .slice(0, 5);

  const closeSidebar = () => setSidebarOpen(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 820px)");
    const updateViewport = () => {
      setIsMobileSidebar(mediaQuery.matches);
      if (!mediaQuery.matches) {
        setSidebarOpen(false);
      }
    };

    updateViewport();
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    if (sidebarOpen && isMobileSidebar) {
      wasMobileSidebarOpen.current = true;
      document.getElementById("customer-navigation-close")?.focus();
    } else if (wasMobileSidebarOpen.current) {
      wasMobileSidebarOpen.current = false;
      if (ticketDialogOpen) {
        return;
      }
      const returnFocusTarget = isMobileSidebar
        ? "customer-navigation-toggle"
        : "customer-global-search";
      document.getElementById(returnFocusTarget)?.focus({ preventScroll: true });
    }
  }, [isMobileSidebar, sidebarOpen, ticketDialogOpen]);

  useEffect(() => {
    if (!ticketCreated) {
      return;
    }
    const timer = window.setTimeout(() => {
      setTicketCreated(false);
    }, 5000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [ticketCreated]);

  return (
    <div className="dashboard-shell redesign-shell">
      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={closeSidebar}
        />
      )}
      <aside
        id="customer-navigation"
        className={`dashboard-sidebar redesign-sidebar${sidebarOpen ? " is-open" : ""}`}
        aria-label="Customer navigation"
        aria-hidden={isMobileSidebar && !sidebarOpen}
        inert={isMobileSidebar && !sidebarOpen}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setSidebarOpen(false);
            return;
          }
          if (event.key !== "Tab") {
            return;
          }
          const focusableElements = event.currentTarget.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          );
          const firstElement = focusableElements.item(0);
          const lastElement = focusableElements.item(focusableElements.length - 1);
          if (event.shiftKey && document.activeElement === firstElement) {
            event.preventDefault();
            lastElement?.focus();
          } else if (!event.shiftKey && document.activeElement === lastElement) {
            event.preventDefault();
            firstElement?.focus();
          }
        }}
      >
        <Link className="brand-lockup dashboard-brand" to="/dashboard" onClick={closeSidebar}>
          <BrandMark />
          <span><strong>SupportDesk</strong><small>Customer Panel</small></span>
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="sidebar-close-button"
          id="customer-navigation-close"
          aria-label="Close navigation"
          onClick={closeSidebar}
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        </Button>
        <p className="sidebar-label">MAIN MENU</p>
        <nav className="side-nav" aria-label="Dashboard navigation">
          <a className="side-nav-link active" href="#overview" aria-current="page" onClick={closeSidebar}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" /></svg>
            Dashboard
          </a>
          <a className="side-nav-link" href="#my-tickets" onClick={closeSidebar}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /><path d="M4.5 4.8V9h4.2M12 7.5V12l3 1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
            My Tickets
          </a>
          <button type="button" className="side-nav-link" onClick={() => { setTicketDialogOpen(true); closeSidebar(); }}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.7" /><path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            Create Ticket
          </button>
          <a className="side-nav-link" href="#customer-global-search" onClick={closeSidebar}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" /><path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            Search
          </a>
        </nav>
        <div className="sidebar-footer">
          <a className="side-nav-link" href="#recent-activity" onClick={closeSidebar}>
            <span className="sidebar-help-icon" aria-hidden="true">?</span> Help &amp; Support
          </a>
          <Button type="button" variant="secondary" size="sm" onClick={logout} className="sidebar-logout-button">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M8 3.5H4.5v13H8M11.5 6.5 15 10l-3.5 3.5M7.5 10H15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Log out
          </Button>
        </div>
      </aside>

      <div
        className="dashboard-main"
        aria-hidden={isMobileSidebar && sidebarOpen}
        inert={isMobileSidebar && sidebarOpen}
      >
        <header className="dashboard-header">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="workspace-nav-toggle"
            id="customer-navigation-toggle"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-controls="customer-navigation"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              {sidebarOpen ? (
                <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              ) : (
                <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              )}
            </svg>
            <span className="sr-only">{sidebarOpen ? "Close navigation" : "Open navigation"}</span>
          </Button>
          <form
            className="workspace-search"
            role="search"
            aria-label="Search tickets"
            onSubmit={(event) => {
              event.preventDefault();
              updateFilters({ search: search.trim() || undefined, page: 1 });
              document.getElementById("my-tickets")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <Field
              id="customer-global-search"
              label="Search tickets"
              labelHidden
              variant="filter"
              as="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tickets..."
            />
            <button type="submit" aria-label="Search tickets">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.8" /><path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
          </form>
          <span className="header-spacer" />
          <span className="header-notification" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <details className="profile-menu">
            <summary className="user-chip">
              <span className="avatar" aria-hidden="true">{getUserInitials(user.name)}</span>
              <span className="user-chip-copy"><span className="user-chip-name">{user.name}</span><span className="user-chip-role">{user.role}</span></span>
              <svg className="profile-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </summary>
            <div className="profile-menu-content">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
              <Button type="button" variant="secondary" size="sm" onClick={logout}>Log out</Button>
            </div>
          </details>
        </header>

        <main className="dashboard-content" id="overview">
          <section className="workspace-welcome" aria-labelledby="welcome-title">
            <div>
              <h1 id="welcome-title">Welcome back, {user.name}!</h1>
              <p>Here’s an overview of your support tickets.</p>
            </div>
            <Button type="button" variant="primary" size="md" onClick={() => setTicketDialogOpen(true)}>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              Create Ticket
            </Button>
          </section>

          {error && (
            <div className="dashboard-error" role="alert">
              <span>{error}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => void refresh()}>Try again</Button>
            </div>
          )}

          <section className="ticket-stats-grid" aria-label="Ticket totals" aria-busy={loading}>
            {[
              { label: "My Tickets", value: data?.totals.total, color: "blue", icon: "ticket" },
              { label: "Resolved", value: data?.totals.resolved, color: "green", icon: "check" },
              { label: "In Progress", value: data?.totals.inProgress, color: "amber", icon: "clock" },
              { label: "Open", value: data?.totals.open, color: "red", icon: "alert" },
            ].map((stat) => (
              <article className="ticket-stat-card" key={stat.label}>
                <span className={`ticket-stat-icon stat-icon-${stat.color}`} aria-hidden="true">
                  {stat.icon === "ticket" ? (
                    <svg viewBox="0 0 24 24" fill="none"><path d="M4 8a2 2 0 0 0 0 4v4h16v-4a2 2 0 0 1 0-4V4H4v4Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M12 7v2M12 12v2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
                  ) : stat.icon === "check" ? (
                    <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.7" /><path d="m8 12 2.5 2.5L16 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  ) : stat.icon === "clock" ? (
                    <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.7" /><path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.7" /><path d="M12 7v5M12 16v.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
                  )}
                </span>
                <span className="ticket-stat-copy">
                  <span className="ticket-stat-label">{stat.label}</span>
                  <strong>{loading && !data ? "—" : stat.value ?? "—"}</strong>
                </span>
              </article>
            ))}
          </section>

          {data && (
            <TicketAnalytics
              totals={data.totals}
              tickets={data.analyticsTickets}
              totalTicketCount={data.totals.total}
            />
          )}

          <section className="dashboard-bottom-grid">
            <section className="activity-panel dashboard-panel" id="recent-activity" aria-labelledby="activity-title" aria-busy={loading}>
              <div className="panel-title-row">
                <div><h2 id="activity-title">Recent Ticket Activity</h2><p>Latest updates on your requests.</p></div>
              </div>
              {loading && !data ? (
                <p className="activity-message">Loading recent activity...</p>
              ) : activities.length > 0 ? (
                <ol className="activity-timeline">
                  {activities.map(({ ticket, action, status, date }) => (
                    <li className="activity-item" key={ticket.id}>
                      <span className={`activity-marker activity-${ticket.status}`} aria-hidden="true" />
                      <div className="activity-body">
                        <div className="activity-title-row">
                          <Link
                            className="dashboard-activity-link"
                            to={`/tickets/${encodeURIComponent(ticket.id)}`}
                          >
                            {ticket.title}
                          </Link>
                          <time dateTime={date}>{formatActivityDate(date)}</time>
                        </div>
                        <p>
                          <span>{action}</span>
                          <span className="activity-status">Status: {status}</span>
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="activity-empty">
                  <strong>No recent activity</strong>
                  <p>Your ticket updates will appear here.</p>
                </div>
              )}
            </section>

            <section className="dashboard-panel recent-tickets-panel" id="my-tickets" aria-labelledby="recent-tickets-title">
              <div className="panel-title-row">
                <div><h2 id="recent-tickets-title">My Recent Tickets</h2><p>Search and manage your support requests.</p></div>
                <a className="dashboard-view-all" href="#ticket-search">View All <span aria-hidden="true">→</span></a>
              </div>
              <TicketList
                key={filters.search ?? "all"}
                compact
                tickets={data?.recentTickets ?? []}
                loading={loading}
                error={error}
                filters={filters}
                total={data?.filteredTotal ?? 0}
                onRetry={() => void refresh()}
                onFiltersChange={updateFilters}
              />
            </section>
          </section>
          <footer className="dashboard-footer">SupportDesk</footer>
        </main>
      </div>
      {ticketCreated && (
        <div className="ticket-success" role="status">
          <span>Your ticket was submitted successfully.</span>
          <button
            type="button"
            className="ticket-success-dismiss"
            aria-label="Dismiss notification"
            onClick={() => setTicketCreated(false)}
          >
            ×
          </button>
        </div>
      )}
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

  if (user.role === "agent") {
    return (
      <Navigate
        to={`/agent/tickets/${encodeURIComponent(ticketId ?? "")}`}
        replace
      />
    );
  }

  return <TicketDetails />;
}

function AgentTicketsRoute({
  userId,
  assignedOnly,
}: {
  userId: string;
  assignedOnly: boolean;
}) {
  const location = useLocation();

  return (
    <AgentTicketsPage
      key={`${location.pathname}${location.search}`}
      userId={userId}
      assignedOnly={assignedOnly}
    />
  );
}

function AdminTicketsRoute() {
  const location = useLocation();
  return <AdminTicketsPage key={location.search} />;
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
    if (!result) {
      return;
    }
    navigate(getUserHome(result.user.role));
  };

  const handleRegister = async (
    name: string,
    email: string,
    password: string
  ) => {
    const result = await register(name, email, password);
    if (!result) {
      return;
    }
    navigate("/login");
  };

  if (loading) {
    return <main className="loading-screen" aria-live="polite"><span className="loading-mark"><BrandMark /></span><span>Getting your workspace ready...</span></main>;
  }

  const userHome = getUserHome(user?.role);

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
          user?.role === "customer" ? (
            <Dashboard user={user} logout={logout} />
          ) : user ? (
            <Navigate to={userHome} replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/agent"
        element={
          user?.role === "agent" ? (
            <AgentLayout user={user} logout={logout} />
          ) : user ? (
            <Navigate to={userHome} replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      >
        <Route index element={user?.role === "agent" ? <AgentDashboard user={user} /> : null} />
        <Route
          path="tickets"
          element={
            user?.role === "agent" ? (
              <AgentTicketsRoute userId={user.id} assignedOnly />
            ) : null
          }
        />
        <Route
          path="all-tickets"
          element={
            user?.role === "agent" ? (
              <AgentTicketsRoute userId={user.id} assignedOnly={false} />
            ) : null
          }
        />
        <Route
          path="tickets/:ticketId"
          element={user?.role === "agent" ? <TicketDetails agentMode /> : null}
        />
      </Route>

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
        <Route path="tickets" element={<AdminTicketsRoute />} />
        <Route
          path="tickets/:ticketId"
          element={<TicketDetails adminMode canSuggestReply />}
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