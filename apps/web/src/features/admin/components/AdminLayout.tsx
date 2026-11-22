import { NavLink, Outlet } from "react-router-dom";
import "./AdminLayout.css";

interface AdminLayoutProps {
  user: {
    name: string;
  };
  logout: () => void;
}

export default function AdminLayout({ user, logout }: AdminLayoutProps) {
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <NavLink className="admin-brand" to="/admin" end>
          <span className="admin-brand-mark" aria-hidden="true">
            SD
          </span>
          <span>
            <strong>SupportDesk</strong>
            <small>Administration</small>
          </span>
        </NavLink>

        <nav className="admin-navigation" aria-label="Admin navigation">
          <span className="admin-navigation-label">WORKSPACE</span>
          <NavLink to="/admin" end>
            <span aria-hidden="true">⌂</span> Dashboard
          </NavLink>
          <NavLink to="/admin/tickets">
            <span aria-hidden="true">▤</span> All tickets
          </NavLink>
          <NavLink to="/admin/users">
            <span aria-hidden="true">♙</span> Users
          </NavLink>
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-sidebar-user">
            <span className="admin-user-avatar" aria-hidden="true">
              {user.name.trim().charAt(0).toUpperCase()}
            </span>
            <span>
              <strong>{user.name}</strong>
              <small>Administrator</small>
            </span>
          </div>
          <button type="button" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <span>Support operations</span>
          <span className="admin-topbar-indicator">
            <span aria-hidden="true" /> Admin workspace
          </span>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
