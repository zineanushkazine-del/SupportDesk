import { useState, type FormEvent } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import Button from "../../../components/ui/Button";
import Field from "../../../components/ui/Field";
import type { AuthUser } from "../../auth/api/auth.api";

interface AgentLayoutProps {
  user: AuthUser;
  logout: () => void;
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function AgentNavigationIcon({ name }: { name: "dashboard" | "tickets" | "search" }) {
  if (name === "dashboard") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
        <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
        <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    );
  }

  if (name === "search") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" />
        <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v10a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17V7A2.5 2.5 0 0 1 6 4.5Z" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 9h8M8 13h8M8 17h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export default function AgentLayout({ user, logout }: AgentLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  const closeSidebar = () => setSidebarOpen(false);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = search.trim();
    navigate(
      query
        ? `/agent/all-tickets?search=${encodeURIComponent(query)}`
        : "/agent/all-tickets"
    );
    closeSidebar();
  };

  return (
    <div className="admin-shell redesign-shell agent-shell">
      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={closeSidebar}
        />
      )}
      <aside
        className={`admin-sidebar redesign-sidebar agent-sidebar${sidebarOpen ? " is-open" : ""}`}
      >
        <NavLink className="admin-brand" to="/agent" end onClick={closeSidebar}>
          <span className="admin-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M7 8.5A3.5 3.5 0 0 1 10.5 5h11A3.5 3.5 0 0 1 25 8.5v9a3.5 3.5 0 0 1-3.5 3.5h-5.8L10 26v-5h-.5A3.5 3.5 0 0 1 6 17.5v-9A3.5 3.5 0 0 1 9.5 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M11 12h10M11 16h6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </span>
          <span>
            <strong>SupportDesk</strong>
            <small>Agent Panel</small>
          </span>
        </NavLink>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="sidebar-close-button"
          aria-label="Close navigation"
          onClick={closeSidebar}
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </Button>

        <nav className="admin-navigation" aria-label="Agent navigation">
          <span className="admin-navigation-label">MAIN MENU</span>
          <NavLink to="/agent" end onClick={closeSidebar}>
            <span><AgentNavigationIcon name="dashboard" /></span>
            Dashboard
          </NavLink>
          <NavLink to="/agent/tickets" onClick={closeSidebar}>
            <span><AgentNavigationIcon name="tickets" /></span>
            My Assigned Tickets
          </NavLink>
          <NavLink
            to="/agent/all-tickets"
            className={() =>
              `agent-navigation-link${location.pathname === "/agent/all-tickets" && !location.hash ? " active" : ""}`
            }
            onClick={closeSidebar}
          >
            <span><AgentNavigationIcon name="tickets" /></span>
            All Accessible Tickets
          </NavLink>
          <NavLink
            to="/agent/all-tickets#agent-ticket-search"
            className={() =>
              `agent-navigation-link${location.hash === "#agent-ticket-search" ? " active" : ""}`
            }
            onClick={closeSidebar}
          >
            <span><AgentNavigationIcon name="search" /></span>
            Search
          </NavLink>
        </nav>

        <div className="admin-sidebar-footer sidebar-footer">
          <div className="admin-sidebar-user">
            <span className="admin-user-avatar" aria-hidden="true">
              {getInitials(user.name)}
            </span>
            <span>
              <strong>{user.name}</strong>
              <small>Support Agent</small>
            </span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="sidebar-logout-button"
            onClick={logout}
          >
            Log out
          </Button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="workspace-nav-toggle"
            aria-label="Open navigation"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="sr-only">Open navigation</span>
          </Button>
          <form className="workspace-search" onSubmit={submitSearch}>
            <Field
              id="agent-global-search"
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
              <AgentNavigationIcon name="search" />
            </button>
          </form>
          <span className="admin-topbar-spacer" />
          <details className="profile-menu">
            <summary className="admin-profile-chip">
              <span className="admin-user-avatar" aria-hidden="true">
                {getInitials(user.name)}
              </span>
              <span>{user.name}<small>Support Agent</small></span>
              <svg className="profile-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="profile-menu-content">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
              <Button type="button" variant="secondary" size="sm" onClick={logout}>
                Log out
              </Button>
            </div>
          </details>
        </header>
        <main className="admin-content agent-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
