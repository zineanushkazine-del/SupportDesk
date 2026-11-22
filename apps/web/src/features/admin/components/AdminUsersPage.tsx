import { useEffect, useState, type FormEvent } from "react";
import {
  listAdminUsers,
  updateAdminUser,
  type AdminUser,
  type AdminUserRole,
} from "../api/admin.api";
import "./AdminUsersPage.css";

interface AdminUsersPageProps {
  currentUserId: string;
  onCurrentUserUpdated: (user: AdminUser) => void;
}

type UserDraft = Pick<AdminUser, "name" | "role">;

const roles: AdminUserRole[] = ["customer", "agent", "admin"];
const pageSize = 20;

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function formatCreatedAt(value: string) {
  return new Date(value).toLocaleDateString();
}

export default function AdminUsersPage({
  currentUserId,
  onCurrentUserUpdated,
}: AdminUsersPageProps) {
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<AdminUserRole | undefined>();
  const [page, setPage] = useState(1);
  const [response, setResponse] = useState<{
    key: string;
    users?: AdminUser[];
    total?: number;
    error?: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, UserDraft>>({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const requestKey = JSON.stringify({ search, role, page, revision });
  const currentResponse =
    response?.key === requestKey ? response : null;
  const users = currentResponse?.users ?? [];
  const total = currentResponse?.total ?? 0;
  const loading = currentResponse === null;
  const error = currentResponse?.error ?? null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    let active = true;

    void listAdminUsers({ page, limit: pageSize, role, search })
      .then(({ users: results, total: count }) => {
        if (active) {
          setResponse({ key: requestKey, users: results, total: count });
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
  }, [page, requestKey, role, search]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearch(searchDraft.trim());
    setPage(1);
    setSaveMessage(null);
  };

  const getDraft = (user: AdminUser): UserDraft =>
    drafts[user.id] ?? { name: user.name, role: user.role };

  const updateDraft = (user: AdminUser, changes: Partial<UserDraft>) => {
    setDrafts((current) => {
      const existing = current[user.id] ?? {
        name: user.name,
        role: user.role,
      };

      return {
        ...current,
        [user.id]: { ...existing, ...changes },
      };
    });
    setSaveMessage(null);
  };

  const saveUser = async (user: AdminUser) => {
    const draft = getDraft(user);
    setSavingUserId(user.id);
    setSaveError(null);
    setSaveMessage(null);

    try {
      const updatedUser = await updateAdminUser(user.id, {
        name: draft.name.trim(),
        role: draft.role,
      });
      setDrafts((current) => {
        const next = { ...current };
        delete next[user.id];
        return next;
      });
      setSaveMessage(`Updated ${updatedUser.name}.`);
      if (updatedUser.id === currentUserId) {
        onCurrentUserUpdated(updatedUser);
      }
      setRevision((current) => current + 1);
    } catch (requestError) {
      setSaveError(getErrorMessage(requestError));
    } finally {
      setSavingUserId(null);
    }
  };

  return (
    <section className="admin-users-page" aria-labelledby="admin-users-title">
      <header className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">ACCOUNT DIRECTORY</span>
          <h1 id="admin-users-title">User management</h1>
          <p>Review accounts and update user names or roles.</p>
        </div>
        <span className="admin-user-count">{total} users</span>
      </header>

      <form className="admin-user-filters" onSubmit={handleSearch}>
        <input
          type="search"
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search name or email..."
          aria-label="Search users"
        />
        <select
          value={role ?? ""}
          onChange={(event) => {
            setRole((event.target.value || undefined) as
              | AdminUserRole
              | undefined);
            setPage(1);
          }}
          aria-label="Filter by role"
        >
          <option value="">All roles</option>
          {roles.map((userRole) => (
            <option value={userRole} key={userRole}>
              {userRole}
            </option>
          ))}
        </select>
        <button type="submit">Search</button>
      </form>

      {saveError && (
        <p className="admin-user-error" role="alert">
          {saveError}
        </p>
      )}
      {saveMessage && (
        <p className="admin-user-success" role="status">
          {saveMessage}
        </p>
      )}

      {loading ? (
        <p className="admin-user-message" role="status">
          Loading users...
        </p>
      ) : error ? (
        <div className="admin-user-message admin-user-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setRevision((value) => value + 1)}>
            Try again
          </button>
        </div>
      ) : users.length === 0 ? (
        <div className="admin-user-message">No users match these filters.</div>
      ) : (
        <div className="admin-user-list">
          {users.map((user) => {
            const draft = getDraft(user);

            return (
              <article className="admin-user-card" key={user.id}>
                <div className="admin-user-account">
                  <span className="admin-user-avatar" aria-hidden="true">
                    {user.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <strong>{user.name}</strong>
                    <span>{user.email}</span>
                    <small>Joined {formatCreatedAt(user.createdAt)}</small>
                  </div>
                </div>

                <div className="admin-user-edit">
                  <label>
                    Name
                    <input
                      type="text"
                      value={draft.name}
                      maxLength={100}
                      onChange={(event) =>
                        updateDraft(user, { name: event.target.value })
                      }
                      aria-label={`Name for ${user.email}`}
                    />
                  </label>
                  <label>
                    Role
                    <select
                      value={draft.role}
                      onChange={(event) =>
                        updateDraft(user, {
                          role: event.target.value as AdminUserRole,
                        })
                      }
                      aria-label={`Role for ${user.email}`}
                    >
                      {roles.map((userRole) => (
                        <option value={userRole} key={userRole}>
                          {userRole}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="admin-user-save"
                    onClick={() => void saveUser(user)}
                    disabled={savingUserId === user.id || !draft.name.trim()}
                  >
                    {savingUserId === user.id ? "Saving..." : "Save"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loading && !error && users.length > 0 && (
        <nav className="admin-user-pagination" aria-label="User pages">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
