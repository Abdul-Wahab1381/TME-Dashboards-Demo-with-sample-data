"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useUserAccess } from "@/components/AuthGuard";
import {
  ALL_DASHBOARD_HREFS,
  isSuperAdminEmail,
  type UserAccessProfile,
  type UserRole,
} from "@/lib/access";
import { authFetch } from "@/lib/auth-fetch";
import { DASHBOARDS, GROUPS } from "@/lib/hub";

const DASHBOARD_NAME_BY_HREF = new Map<string, string>(
  DASHBOARDS.filter((d): d is typeof d & { href: string } => Boolean(d.href)).map(
    (d) => [d.href, d.name],
  ),
);

function generateStrongPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$%&*!";
  const all = upper + lower + digits + symbols;
  const pick = (chars: string) =>
    chars[Math.floor(Math.random() * chars.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export default function AdminUsersClient() {
  const { profile, refreshProfile } = useUserAccess();
  const [users, setUsers] = useState<UserAccessProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "user">("all");
  const [expandedUid, setExpandedUid] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [showCreatePw, setShowCreatePw] = useState(false);
  const [createRole, setCreateRole] = useState<UserRole>("user");
  const [createDashboards, setCreateDashboards] = useState<string[]>([]);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit modal state
  const [editUser, setEditUser] = useState<UserAccessProfile | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("user");
  const [editDashboards, setEditDashboards] = useState<string[]>([]);
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset password modal state
  const [pwUser, setPwUser] = useState<UserAccessProfile | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch("/api/admin/users", { cache: "no-store" });
      const data = (await res.json()) as { users?: UserAccessProfile[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setUsers(data.users ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (profile?.role === "admin") {
      void loadUsers();
    }
  }, [profile?.role, loadUsers]);

  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === "admin").length;
    const custom = users.filter((u) => u.role === "user").length;
    const active = users.filter((u) => u.active).length;
    return { total, admins, custom, active };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter]);

  function openCreateModal() {
    setCreateName("");
    setCreateEmail("");
    setCreatePassword("");
    setShowCreatePw(false);
    setCreateRole("user");
    setCreateDashboards([]);
    setCreateError(null);
    setShowCreate(true);
  }

  function openEditModal(u: UserAccessProfile) {
    setEditUser(u);
    setEditName(u.name);
    setEditRole(u.role);
    setEditDashboards(
      u.role === "admin" ? [...ALL_DASHBOARD_HREFS] : [...u.allowedDashboards],
    );
    setEditActive(u.active);
    setEditError(null);
  }

  function openPwModal(u: UserAccessProfile) {
    setPwUser(u);
    setNewPassword("");
    setShowNewPw(false);
    setPwError(null);
  }

  function toggleDashboardSelection(
    href: string,
    list: string[],
    setter: (next: string[]) => void,
  ) {
    if (list.includes(href)) {
      setter(list.filter((item) => item !== href));
    } else {
      setter([...list, href]);
    }
  }

  async function handleCreateSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateError(null);

    if (createName.trim().length < 2) {
      setCreateError("Please enter the user's full name (at least 2 characters).");
      return;
    }
    if (!createEmail.trim()) {
      setCreateError("Please enter a valid work email address.");
      return;
    }
    if (createPassword.length < 6) {
      setCreateError("Password must be at least 6 characters long.");
      return;
    }

    setCreating(true);
    try {
      const res = await authFetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim(),
          email: createEmail.trim(),
          password: createPassword,
          role: createRole,
          allowedDashboards: createRole === "admin" ? ["*"] : createDashboards,
        }),
      });
      const data = (await res.json()) as { user?: UserAccessProfile; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to create user.");
      }
      setShowCreate(false);
      flashToast(`Created account for ${data.user?.email ?? createEmail.trim()}`);
      await loadUsers();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create user.");
    } finally {
      setCreating(false);
    }
  }

  async function handleEditSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editUser) return;
    setEditError(null);
    setSavingEdit(true);
    try {
      const res = await authFetch(`/api/admin/users/${encodeURIComponent(editUser.uid)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          role: editRole,
          allowedDashboards: editRole === "admin" ? ["*"] : editDashboards,
          active: editActive,
        }),
      });
      const data = (await res.json()) as { user?: UserAccessProfile; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to update user.");
      }
      setEditUser(null);
      flashToast(`Updated access for ${data.user?.email ?? editUser.email}`);
      await loadUsers();
      if (profile && editUser.uid === profile.uid) {
        await refreshProfile();
      }
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update user.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pwUser) return;
    setPwError(null);
    if (newPassword.length < 6) {
      setPwError("New password must be at least 6 characters long.");
      return;
    }
    setSavingPw(true);
    try {
      const res = await authFetch(`/api/admin/users/${encodeURIComponent(pwUser.uid)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: newPassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to reset password.");
      }
      setPwUser(null);
      flashToast(`Password updated for ${pwUser.email}`);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Failed to reset password.");
    } finally {
      setSavingPw(false);
    }
  }

  async function handleToggleActive(u: UserAccessProfile) {
    if (isSuperAdminEmail(u.email) || busyUid) return;
    setBusyUid(u.uid);
    try {
      const res = await authFetch(`/api/admin/users/${encodeURIComponent(u.uid)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !u.active }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to update account status.");
      }
      flashToast(
        `${u.email} is now ${!u.active ? "Active" : "Disabled"}`,
      );
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setBusyUid(null);
    }
  }

  async function handleDeleteUser(u: UserAccessProfile) {
    if (isSuperAdminEmail(u.email) || busyUid) return;
    const confirmed = window.confirm(
      `Permanently delete ${u.name} (${u.email}) from the demo user list? This cannot be undone.`,
    );
    if (!confirmed) return;

    setBusyUid(u.uid);
    try {
      const res = await authFetch(`/api/admin/users/${encodeURIComponent(u.uid)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete user.");
      }
      flashToast(`Deleted account ${u.email}`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusyUid(null);
    }
  }

  if (profile && profile.role !== "admin") {
    return null;
  }

  return (
    <div className="admin-page">
      {/* ---------- HERO ---------- */}
      <section className="hero">
        <div className="hero-mesh" aria-hidden />
        <div>
          <div className="hero-kicker">Administration · Security & RBAC</div>
          <h1>Admin Settings & User Access</h1>
          <p className="hero-lead">
            Manage NSE Business Intelligence accounts, assign <b>Admin</b>{" "}
            authority, or restrict <b>Custom Users</b> to specific dashboards.
          </p>
        </div>
        <div className="admin-hero-actions">
          <button
            type="button"
            className="btn-primary admin-create-btn"
            onClick={openCreateModal}
          >
            <Plus size={17} /> Create User
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void loadUsers()}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "nx-spin" : ""} /> Refresh
          </button>
        </div>
      </section>

      {toast && (
        <div className="admin-toast" role="status" aria-live="polite">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="login-error" role="alert" style={{ marginTop: 14 }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {/* ---------- KPI SUMMARY STRIP ---------- */}
      <div className="kpi-grid kpi-4" style={{ marginTop: 16 }}>
        <div className="kpi featured">
          <div className="kpi-top">
            <span className="kpi-label">Total Users</span>
            <span className="kpi-icon">
              <Users size={18} />
            </span>
          </div>
          <div className="kpi-value num">{stats.total}</div>
          <div className="kpi-hint">Registered demo accounts</div>
        </div>

        <div className="kpi gold">
          <div className="kpi-top">
            <span className="kpi-label">Admins (Full Authority)</span>
            <span className="kpi-icon">
              <ShieldCheck size={18} />
            </span>
          </div>
          <div className="kpi-value num">{stats.admins}</div>
          <div className="kpi-hint">All {ALL_DASHBOARD_HREFS.length} dashboards + user management</div>
        </div>

        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-label">Custom Users (Restricted)</span>
            <span className="kpi-icon">
              <Lock size={18} />
            </span>
          </div>
          <div className="kpi-value num">{stats.custom}</div>
          <div className="kpi-hint">Scoped to assigned dashboards only</div>
        </div>

        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-label">Active Accounts</span>
            <span className="kpi-icon">
              <UserCheck size={18} />
            </span>
          </div>
          <div className="kpi-value num">{stats.active}</div>
          <div className="kpi-hint">
            {stats.total - stats.active} disabled account
            {stats.total - stats.active === 1 ? "" : "s"}
          </div>
        </div>
      </div>

      {/* ---------- USERS DIRECTORY TABLE ---------- */}
      <section className="card admin-directory-card" style={{ marginTop: 18 }}>
        <div className="admin-toolbar">
          <div>
            <h2 className="card-title">Users Directory & Access Control</h2>
            <p className="card-sub">
              Showing {filteredUsers.length} of {users.length} accounts
            </p>
          </div>

          <div className="admin-toolbar-controls">
            <div className="admin-search-box">
              <Search size={15} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or email..."
                aria-label="Search users"
              />
            </div>

            <div className="admin-role-tabs" role="tablist" aria-label="Filter by role">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "admin", label: "Admins" },
                  { id: "user", label: "Custom Users" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={roleFilter === tab.id}
                  className={`admin-role-tab ${roleFilter === tab.id ? "active" : ""}`}
                  onClick={() => setRoleFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="admin-loading-row">
            <Loader2 size={20} className="nx-spin" />
            <span>Loading user directory...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="empty">No users match your search or role filter.</div>
        ) : (
          <div className="table-wrap wide-table mobile-cards">
            <table className="table admin-users-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Access Scope</th>
                  <th>Status</th>
                  <th className="r">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const isSuper = isSuperAdminEmail(u.email);
                  const isExpanded = expandedUid === u.uid;
                  const isBusy = busyUid === u.uid;
                  const allowedNames = u.allowedDashboards.map(
                    (href) => DASHBOARD_NAME_BY_HREF.get(href) ?? href,
                  );

                  return (
                    <tr key={u.uid}>
                      <td className="mobile-primary" data-label="User">
                        <div className="admin-user-cell">
                          <div className="admin-user-name">
                            <b>{u.name}</b>
                            {isSuper &&
                              u.name.trim().toLowerCase() !== "super admin" && (
                                <span className="pill good admin-super-pill">
                                  Super Admin
                                </span>
                              )}
                          </div>
                          <div className="admin-user-email">{u.email}</div>
                        </div>
                      </td>

                      <td data-label="Role">
                        <span
                          className={`pill ${u.role === "admin" ? "good" : "warn"}`}
                        >
                          {isSuper
                            ? "Super Admin"
                            : u.role === "admin"
                              ? "Admin"
                              : "Custom User"}
                        </span>
                      </td>

                      <td data-label="Access Scope" style={{ whiteSpace: "normal" }}>
                        {u.role === "admin" ? (
                          <span className="admin-scope-all">
                            <ShieldCheck size={14} /> All {ALL_DASHBOARD_HREFS.length} Dashboards
                          </span>
                        ) : u.allowedDashboards.length === 0 ? (
                          <span className="admin-scope-none">
                            0 / {ALL_DASHBOARD_HREFS.length} Dashboards (No access)
                          </span>
                        ) : (
                          <div>
                            <button
                              type="button"
                              className="admin-scope-toggle"
                              onClick={() =>
                                setExpandedUid(isExpanded ? null : u.uid)
                              }
                              title={allowedNames.join(", ")}
                            >
                              {u.allowedDashboards.length} / {ALL_DASHBOARD_HREFS.length}{" "}
                              Dashboards ({isExpanded ? "Hide" : "View"})
                            </button>
                            {isExpanded && (
                              <div className="admin-scope-chips">
                                {allowedNames.map((n) => (
                                  <span key={n} className="admin-scope-chip">
                                    {n}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td data-label="Status">
                        <button
                          type="button"
                          className={`admin-status-toggle ${u.active ? "is-active" : "is-disabled"}`}
                          onClick={() => void handleToggleActive(u)}
                          disabled={isSuper || isBusy}
                          title={
                            isSuper
                              ? "Super Admin cannot be disabled"
                              : u.active
                                ? "Click to disable account"
                                : "Click to re-enable account"
                          }
                        >
                          <span className="admin-status-dot" />
                          <span>{u.active ? "Active" : "Disabled"}</span>
                        </button>
                      </td>

                      <td className="r" data-label="Actions">
                        <div className="admin-action-btns">
                          <button
                            type="button"
                            className="admin-act-btn"
                            onClick={() => openEditModal(u)}
                            disabled={isBusy}
                            title="Edit Role & Access"
                          >
                            <UserCog size={14} />
                            <span>Edit Access</span>
                          </button>
                          <button
                            type="button"
                            className="admin-act-btn"
                            onClick={() => openPwModal(u)}
                            disabled={isBusy}
                            title="Reset Password"
                          >
                            <KeyRound size={14} />
                            <span>Password</span>
                          </button>
                          <button
                            type="button"
                            className="admin-act-btn danger"
                            onClick={() => void handleDeleteUser(u)}
                            disabled={isSuper || isBusy}
                            title={
                              isSuper
                                ? "Super Admin cannot be deleted"
                                : "Delete User"
                            }
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---------- CREATE USER MODAL ---------- */}
      {showCreate && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-user-title"
        >
          <div className="admin-modal">
            <div className="admin-modal-head">
              <div>
                <h3 id="create-user-title">Create New User</h3>
                <p>Create an account with role-based dashboard access.</p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setShowCreate(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {createError && (
              <div className="login-error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="admin-modal-form">
              <div className="admin-form-grid">
                <div className="field">
                  <label htmlFor="create-name">Full Name</label>
                  <input
                    id="create-name"
                    className="input"
                    type="text"
                    placeholder="e.g. Ayesha Khan"
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="create-email">Work Email</label>
                  <input
                    id="create-email"
                    className="input"
                    type="email"
                    placeholder="name@demo.edu"
                    value={createEmail}
                    onChange={(e) => setCreateEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <div className="admin-pw-label-row">
                  <label htmlFor="create-pw">Password (min 6 characters)</label>
                  <button
                    type="button"
                    className="admin-gen-pw-btn"
                    onClick={() => {
                      setCreatePassword(generateStrongPassword(12));
                      setShowCreatePw(true);
                    }}
                  >
                    <Sparkles size={13} /> Generate strong password
                  </button>
                </div>
                <div className="login-password-wrap">
                  <input
                    id="create-pw"
                    className="input login-password-input"
                    type={showCreatePw ? "text" : "password"}
                    placeholder="Enter temporary password"
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="login-password-toggle"
                    onClick={() => setShowCreatePw((v) => !v)}
                    aria-label={showCreatePw ? "Hide password" : "Show password"}
                  >
                    {showCreatePw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="field">
                <label>Role Authority</label>
                <div className="admin-role-cards">
                  <button
                    type="button"
                    className={`admin-role-card ${createRole === "admin" ? "selected" : ""}`}
                    onClick={() => setCreateRole("admin")}
                  >
                    <Shield size={18} />
                    <div>
                      <b>Admin</b>
                      <span>Full access to all {ALL_DASHBOARD_HREFS.length} dashboards + manage users & roles.</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`admin-role-card ${createRole === "user" ? "selected" : ""}`}
                    onClick={() => setCreateRole("user")}
                  >
                    <Lock size={18} />
                    <div>
                      <b>Custom User</b>
                      <span>Access restricted strictly to selected dashboards below.</span>
                    </div>
                  </button>
                </div>
              </div>

              {createRole === "user" && (
                <div className="admin-matrix-section">
                  <div className="admin-matrix-head">
                    <span>
                      Dashboard Access Matrix ({createDashboards.length} /{" "}
                      {ALL_DASHBOARD_HREFS.length} selected)
                    </span>
                    <div className="admin-matrix-actions">
                      <button
                        type="button"
                        onClick={() => setCreateDashboards([...ALL_DASHBOARD_HREFS])}
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreateDashboards([])}
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
                  <div className="admin-matrix-groups">
                    {GROUPS.map((g) => (
                      <div key={g.key} className="admin-matrix-group">
                        <div className="admin-matrix-group-title">{g.name}</div>
                        <div className="admin-matrix-grid">
                          {g.items.map((d) => {
                            if (!d.href) return null;
                            const checked = createDashboards.includes(d.href);
                            return (
                              <label
                                key={d.href}
                                className={`admin-dash-check ${checked ? "checked" : ""}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    toggleDashboardSelection(
                                      d.href!,
                                      createDashboards,
                                      setCreateDashboards,
                                    )
                                  }
                                />
                                <span>{d.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="admin-modal-foot">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setShowCreate(false)}
                  disabled={creating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary admin-submit-btn"
                  disabled={creating}
                >
                  {creating ? (
                    <>
                      <Loader2 size={16} className="nx-spin" /> Creating...
                    </>
                  ) : (
                    <>
                      <Plus size={16} /> Create User
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------- EDIT ROLE & ACCESS MODAL ---------- */}
      {editUser && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-user-title"
        >
          <div className="admin-modal">
            <div className="admin-modal-head">
              <div>
                <h3 id="edit-user-title">Edit Role & Access</h3>
                <p>{editUser.email}</p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setEditUser(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {editError && (
              <div className="login-error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="admin-modal-form">
              <div className="field">
                <label htmlFor="edit-name">Full Name</label>
                <input
                  id="edit-name"
                  className="input"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>

              {isSuperAdminEmail(editUser.email) ? (
                <div className="admin-protected-note">
                  <ShieldAlert size={16} />
                  <span>
                    Super Admin (<b>admin@demo.edu</b>) always retains full Admin
                    authority and active status.
                  </span>
                </div>
              ) : (
                <>
                  <div className="field">
                    <label>Role Authority</label>
                    <div className="admin-role-cards">
                      <button
                        type="button"
                        className={`admin-role-card ${editRole === "admin" ? "selected" : ""}`}
                        onClick={() => setEditRole("admin")}
                      >
                        <Shield size={18} />
                        <div>
                          <b>Admin</b>
                          <span>Full access to all {ALL_DASHBOARD_HREFS.length} dashboards + user management.</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className={`admin-role-card ${editRole === "user" ? "selected" : ""}`}
                        onClick={() => setEditRole("user")}
                      >
                        <Lock size={18} />
                        <div>
                          <b>Custom User</b>
                          <span>Access restricted strictly to checked dashboards.</span>
                        </div>
                      </button>
                    </div>
                  </div>

                  {editRole === "user" && (
                    <div className="admin-matrix-section">
                      <div className="admin-matrix-head">
                        <span>
                          Dashboard Access Matrix ({editDashboards.length} /{" "}
                          {ALL_DASHBOARD_HREFS.length} selected)
                        </span>
                        <div className="admin-matrix-actions">
                          <button
                            type="button"
                            onClick={() =>
                              setEditDashboards([...ALL_DASHBOARD_HREFS])
                            }
                          >
                            Select All
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditDashboards([])}
                          >
                            Clear All
                          </button>
                        </div>
                      </div>
                      <div className="admin-matrix-groups">
                        {GROUPS.map((g) => (
                          <div key={g.key} className="admin-matrix-group">
                            <div className="admin-matrix-group-title">{g.name}</div>
                            <div className="admin-matrix-grid">
                              {g.items.map((d) => {
                                if (!d.href) return null;
                                const checked = editDashboards.includes(d.href);
                                return (
                                  <label
                                    key={d.href}
                                    className={`admin-dash-check ${checked ? "checked" : ""}`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        toggleDashboardSelection(
                                          d.href!,
                                          editDashboards,
                                          setEditDashboards,
                                        )
                                      }
                                    />
                                    <span>{d.name}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="login-remember" style={{ marginTop: 4 }}>
                    <input
                      type="checkbox"
                      checked={editActive}
                      onChange={(e) => setEditActive(e.target.checked)}
                    />
                    Account active (uncheck to disable sign-in immediately)
                  </label>
                </>
              )}

              <div className="admin-modal-foot">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setEditUser(null)}
                  disabled={savingEdit}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary admin-submit-btn"
                  disabled={savingEdit}
                >
                  {savingEdit ? (
                    <>
                      <Loader2 size={16} className="nx-spin" /> Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------- RESET PASSWORD MODAL ---------- */}
      {pwUser && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pw-title"
        >
          <div className="admin-modal admin-modal-sm">
            <div className="admin-modal-head">
              <div>
                <h3 id="reset-pw-title">Reset Password</h3>
                <p>
                  {pwUser.name} ({pwUser.email})
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setPwUser(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {pwError && (
              <div className="login-error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{pwError}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="admin-modal-form">
              <div className="field">
                <div className="admin-pw-label-row">
                  <label htmlFor="reset-pw-input">New Password</label>
                  <button
                    type="button"
                    className="admin-gen-pw-btn"
                    onClick={() => {
                      setNewPassword(generateStrongPassword(12));
                      setShowNewPw(true);
                    }}
                  >
                    <Sparkles size={13} /> Generate
                  </button>
                </div>
                <div className="login-password-wrap">
                  <input
                    id="reset-pw-input"
                    className="input login-password-input"
                    type={showNewPw ? "text" : "password"}
                    placeholder="Minimum 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="login-password-toggle"
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label={showNewPw ? "Hide password" : "Show password"}
                  >
                    {showNewPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="admin-modal-foot">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setPwUser(null)}
                  disabled={savingPw}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary admin-submit-btn"
                  disabled={savingPw}
                >
                  {savingPw ? (
                    <>
                      <Loader2 size={16} className="nx-spin" /> Updating...
                    </>
                  ) : (
                    <>
                      <KeyRound size={15} /> Update Password
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

