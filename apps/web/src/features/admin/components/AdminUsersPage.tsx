import { useEffect, useState, type FormEvent } from "react";
import {
  listAdminUsers,
  updateAdminUser,
  type AdminUser,
  type AdminUserRole,
} from "../api/admin.api";
import Button from "../../../components/ui/Button";
import Field from "../../../components/ui/Field";
import Pagination from "../../../components/ui/Pagination";
import StatusMessage from "../../../components/ui/StatusMessage";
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
        <Field
          id="admin-user-search"
          label="Search users"
          labelHidden
          variant="filter"
          as="input"
          type="search"
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search name or email..."
        />
        <Field
          id="admin-user-role-filter"
          label="Filter by role"
          labelHidden
          as="select"
          variant="filter"
          value={role ?? ""}
          onChange={(event) => {
            setRole((event.target.value || undefined) as
              | AdminUserRole
              | undefined);
            setPage(1);
          }}
        >
          <option value="">All roles</option>
          {roles.map((userRole) => (
            <option value={userRole} key={userRole}>
              {userRole}
            </option>
          ))}
        </Field>
        <Button type="submit" variant="primary" size="sm">Search</Button>
      </form>

      {saveError && (
        <StatusMessage variant="error" as="p" className="admin-user-error">
          {saveError}
        </StatusMessage>
      )}
      {saveMessage && (
        <StatusMessage variant="success" as="p" className="admin-user-success">
          {saveMessage}
        </StatusMessage>
      )}

      {loading ? (
        <StatusMessage variant="loading" as="p" className="admin-user-message">
          Loading users...
        </StatusMessage>
      ) : error ? (
        <StatusMessage
          variant="error"
          className="admin-user-message admin-user-error"
        >
          <span>{error}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => setRevision((value) => value + 1)}>
            Try again
          </Button>
        </StatusMessage>
      ) : users.length === 0 ? (
        <StatusMessage variant="empty" className="admin-user-message">
          No users match these filters.
        </StatusMessage>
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
                  <Field
                    id={`admin-user-name-${user.id}`}
                    label={`Name for ${user.email}`}
                    as="input"
                    variant="default"
                    type="text"
                    value={draft.name}
                    maxLength={100}
                    onChange={(event) =>
                      updateDraft(user, { name: event.target.value })
                    }
                  />
                  <Field
                    id={`admin-user-role-${user.id}`}
                    label={`Role for ${user.email}`}
                    as="select"
                    variant="default"
                    value={draft.role}
                    onChange={(event) =>
                      updateDraft(user, {
                        role: event.target.value as AdminUserRole,
                      })
                    }
                  >
                    {roles.map((userRole) => (
                      <option value={userRole} key={userRole}>
                        {userRole}
                      </option>
                    ))}
                  </Field>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="admin-user-save"
                    onClick={() => void saveUser(user)}
                    loading={savingUserId === user.id}
                    loadingLabel="Saving..."
                    disabled={!draft.name.trim()}
                  >
                    Save
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loading && !error && users.length > 0 && (
        <Pagination
          className="admin-user-pagination"
          ariaLabel="User pages"
          currentPage={page}
          totalPages={totalPages}
          disabled={loading}
          onPageChange={(nextPage) =>
            setPage((current) =>
              Math.max(1, current + (nextPage < page ? -1 : 1))
            )
          }
        />
      )}
    </section>
  );
}
