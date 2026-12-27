import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Mail,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { api, body } from "../api";
import type { Invitation, RoleCode, Staff, StaffList } from "../api";
import { useAuth } from "../auth";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Avatar,
  Empty,
  ErrorBox,
  Loading,
  Modal,
  PageTitle,
  roleName,
  Status,
  Success,
} from "../components/ui";

const roles: RoleCode[] = ["MANAGER", "KITCHEN", "ADMIN"];
const roleDescriptions = {
  MANAGER: "Floor service and guest care",
  KITCHEN: "Food preparation and kitchen work",
  ADMIN: "Staff, access, and restaurant management",
};
export function RolePicker({
  value,
  onChange,
  disabled,
}: {
  value: RoleCode[];
  onChange: (roles: RoleCode[]) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="role-picker" disabled={disabled}>
      <legend>
        Team roles <span className="muted">· Choose one or more</span>
      </legend>
      {roles.map((role) => (
        <label
          className={`role-choice ${value.includes(role) ? "selected" : ""}`}
          key={role}
        >
          <input
            type="checkbox"
            checked={value.includes(role)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...value, role]
                  : value.filter((item) => item !== role),
              )
            }
          />
          <span>
            {role === "KITCHEN" ? (
              <Users size={20} />
            ) : role === "ADMIN" ? (
              <ShieldCheck size={20} />
            ) : (
              <UserRound size={20} />
            )}
          </span>
          <span>
            <strong>{roleName(role)}</strong>
            <small>{roleDescriptions[role]}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
function AccessLink({
  invitation,
  onDone,
}: {
  invitation: Invitation;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const link = `${window.location.origin}/setup#token=${invitation.access.token}`;
  const reset = invitation.access.purpose === "PASSWORD_RESET";
  return (
    <div className="stack">
      <Success>
        {reset
          ? "Recovery link created."
          : "Your team member’s setup link is ready."}
      </Success>
      <div className="access-recipient">
        <Avatar name={invitation.staff.displayName} />
        <div>
          <strong>{invitation.staff.displayName}</strong>
          <span>{invitation.staff.email}</span>
        </div>
      </div>
      <p>
        Share this link privately with{" "}
        {invitation.staff.displayName.split(" ")[0]}. They’ll use it to{" "}
        {reset
          ? "choose a new password"
          : "set their password and activate their account"}
        .
      </p>
      <label className="field">
        {reset ? "Recovery link" : "Account setup link"}
        <textarea
          readOnly
          value={link}
          rows={3}
          onFocus={(event) => event.target.select()}
        />
      </label>
      <small>
        Expires {new Date(invitation.access.expiresAt).toLocaleString()}. Can be
        used once. This link is only shown here.
      </small>
      <ErrorBox message={copyError} />
      <button
        className="button primary full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setCopyError("");
          } catch {
            setCopyError("Select the link above and copy it to share.");
          }
        }}
      >
        {copied ? <Check size={18} /> : <Copy size={18} />}
        {copied ? "Link copied" : "Copy private link"}
      </button>
      <button className="button secondary full" onClick={onDone}>
        Done
      </button>
      <p className="security-note">
        <ShieldCheck size={17} /> Only share this with the named team member.
      </p>
    </div>
  );
}
function StaffEditor({
  member,
  onClose,
  onSaved,
}: {
  member: Staff | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { refresh, staff: self } = useAuth();
  const [name, setName] = useState(member?.displayName || "");
  const [email, setEmail] = useState(member?.email || "");
  const [selectedRoles, setRoles] = useState<RoleCode[]>(
    member?.roles || ["MANAGER"],
  );
  const [status, setStatus] = useState<Staff["status"]>(
    member?.status || "INVITED",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const changed =
    name !== (member?.displayName || "") ||
    email !== (member?.email || "") ||
    selectedRoles.slice().sort().join() !==
      (member?.roles || ["MANAGER"]).slice().sort().join() ||
    status !== (member?.status || "INVITED");
  function close() {
    if (busy) return;
    if (
      invitation &&
      !window.confirm(
        "Have you saved or shared the private link? It won’t be shown again.",
      )
    )
      return;
    if (
      !invitation &&
      changed &&
      !saved &&
      !window.confirm("Discard the changes to this team member?")
    )
      return;
    onClose();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!selectedRoles.length) {
      setError(
        "Choose at least one role so this person can use their workspace.",
      );
      return;
    }
    if (
      member &&
      status === "DISABLED" &&
      member.status !== "DISABLED" &&
      !window.confirm(
        `Disable ${member.displayName}’s account? They will be signed out immediately and won’t be able to sign in.`,
      )
    )
      return;
    setBusy(true);
    try {
      const input = {
        displayName: name.trim(),
        email: email.trim(),
        roles: selectedRoles,
      };
      if (member) {
        await api(`/admin/staff/${member.id}`, {
          method: "PATCH",
          body: body({
            ...input,
            ...(status !== member.status ? { status } : {}),
          }),
        });
        setSaved(true);
        onSaved();
        if (member.id === self?.id) await refresh();
        onClose();
      } else {
        const result = await api<Invitation>("/admin/staff", {
          method: "POST",
          body: body(input),
        });
        setInvitation(result);
        setSaved(true);
        onSaved();
      }
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function reset() {
    if (
      changed &&
      !window.confirm(
        "You have unsaved edits. Create the link using this account’s saved details?",
      )
    )
      return;
    if (
      !window.confirm(
        `Create a new access link for ${member!.displayName}? Their current sessions and any previous access links will stop working.`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      setInvitation(
        await api<Invitation>(`/admin/staff/${member!.id}/reset-access`, {
          method: "POST",
        }),
      );
      setSaved(true);
      onSaved();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      drawer
      title={
        invitation
          ? "Share their access link"
          : member
            ? "Team member details"
            : "Welcome someone new"
      }
      onClose={close}
    >
      {invitation ? (
        <AccessLink invitation={invitation} onDone={onClose} />
      ) : (
        <>
          <p className="muted">
            {member
              ? "Keep their details and access up to date."
              : "Add their details. Then share a private link to get them started."}
          </p>
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              <ErrorBox message={error} />
              <label className="field">
                Full name
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Priya Sharma"
                  autoComplete="name"
                />
              </label>
              <label className="field">
                Work email
                <input
                  type="email"
                  aria-label="Work email"
                  aria-describedby="staff-email-help"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="e.g. priya@restaurant.com"
                  autoComplete="email"
                />
                <small id="staff-email-help">
                  The address they’ll use to sign in.
                </small>
              </label>
              <RolePicker value={selectedRoles} onChange={setRoles} />
              {selectedRoles.includes("ADMIN") && (
                <div className="notice warning">
                  <ShieldCheck size={19} />
                  <span>
                    Admins can manage everyone’s accounts and permissions.
                  </span>
                </div>
              )}
              {member && (
                <label className="field">
                  Account status
                  <select
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value as Staff["status"])
                    }
                  >
                    <option value="ACTIVE">
                      Active — can sign in after setup
                    </option>
                    <option value="INVITED">
                      Setup pending — password not set yet
                    </option>
                    <option value="DISABLED">Disabled — cannot sign in</option>
                  </select>
                  <small>
                    For a disabled account that never finished setup, choose
                    Setup pending, save, then create a new setup link.
                  </small>
                </label>
              )}
              <div className="form-actions">
                <button
                  className="button secondary"
                  type="button"
                  onClick={close}
                >
                  Cancel
                </button>
                <button
                  className="button primary"
                  disabled={busy || (!!member && !changed)}
                >
                  {busy
                    ? "Saving…"
                    : member
                      ? "Save changes"
                      : "Create & get setup link"}
                  {!member && <ArrowRight size={17} />}
                </button>
              </div>
            </fieldset>
          </form>
          {member && (
            <div className="access-reset">
              <h3>Help with signing in</h3>
              <p>
                {member.id === self?.id
                  ? "Use My profile to change your own password. Another admin can help if you need to recover access."
                  : `Create a ${member.status === "INVITED" ? "replacement setup" : "password recovery"} link for this team member. This signs them out of all devices.`}
              </p>
              <button
                className="button secondary"
                onClick={reset}
                disabled={
                  busy || member.status === "DISABLED" || member.id === self?.id
                }
              >
                <Mail size={18} />
                Create {member.status === "INVITED" ? "setup" : "recovery"} link
              </button>
              {member.status === "DISABLED" && (
                <small>
                  Restore this account before creating an access link.
                </small>
              )}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
export function TeamPage({ active }: { active: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<StaffList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [editor, setEditor] = useState<Staff | "new" | null>(null);
  const [success, setSuccess] = useState("");
  useEffect(() => {
    if (active && new URLSearchParams(location.search).get("add") === "1") {
      setEditor("new");
      navigate("/team", { replace: true });
    }
  }, [active, location.search, navigate]);
  useEffect(() => {
    const timeout = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timeout);
  }, [search]);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      page: String(page),
      limit: "10",
      ...(filter ? { status: filter } : {}),
      ...(query ? { search: query } : {}),
    });
    void api<StaffList>(`/admin/staff?${params}`, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        if (!result.items.length && page > 1) setPage(page - 1);
        else setData(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [active, query, filter, page, version]);
  return (
    <>
      <PageTitle
        eyebrow="PEOPLE MAKE THE PLACE"
        title="Your team, in good hands."
        description="A clear view of everyone who keeps service running."
        action={
          <button
            className="button primary"
            onClick={() => {
              setSuccess("");
              setEditor("new");
            }}
          >
            <Plus size={19} />
            Add team member
          </button>
        }
      />
      {success && <Success>{success}</Success>}
      <div className="team-tip">
        <span className="tip-icon">
          <Users size={24} />
        </span>
        <div>
          <strong>Great service is a team effort.</strong>
          <p>
            Give each person the right access, so they can focus on what they do
            best.
          </p>
        </div>
        <span className="tag">ADMIN WORKSPACE</span>
      </div>
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>
              Team members{" "}
              <span className="count">
                {loading ? "…" : (data?.total ?? "—")}
              </span>
            </h2>
            <p>Manage accounts, roles, and access.</p>
          </div>
          <button
            className="button quiet"
            onClick={() => setVersion((value) => value + 1)}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
        <div className="team-tools">
          <label className="search-field">
            <Search size={19} />
            <input
              aria-label="Search team members"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name or email…"
              maxLength={100}
            />
            {search && (
              <button
                className="text-button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                Clear
              </button>
            )}
          </label>
          <label className="filter-label">
            Status
            <select
              aria-label="Filter by status"
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INVITED">Setup pending</option>
              <option value="DISABLED">Disabled</option>
            </select>
          </label>
        </div>
        <ErrorBox message={error} />
        {loading ? (
          <Loading label="Loading your team…" />
        ) : error ? (
          <Empty title="Your team couldn’t be loaded">
            Use Refresh to try again.
          </Empty>
        ) : !data?.items.length ? (
          <Empty
            title={
              query || filter
                ? "No matching team members"
                : "Your team starts here"
            }
          >
            {query || filter
              ? "Try another name or choose a different status."
              : "Add your first team member to help get service running."}
          </Empty>
        ) : (
          <>
            <div className="table-wrap">
              <table className="staff-table">
                <thead>
                  <tr>
                    <th>TEAM MEMBER</th>
                    <th>ROLE</th>
                    <th>STATUS</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <div className="person">
                          <Avatar name={member.displayName} />
                          <div>
                            <strong>{member.displayName}</strong>
                            <span>{member.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="role-tags">
                          {member.roles.map((role) => (
                            <span
                              className={`role-tag ${role.toLowerCase()}`}
                              key={role}
                            >
                              {roleName(role)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <Status status={member.status} />
                      </td>
                      <td>
                        <button
                          className="button quiet"
                          onClick={() => {
                            setSuccess("");
                            setEditor(member);
                          }}
                          aria-label={`Manage ${member.displayName}`}
                        >
                          Manage <ArrowDownLeft size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <span>
                Showing {(page - 1) * 10 + 1}–{Math.min(page * 10, data.total)}{" "}
                of {data.total} people
              </span>
              <div>
                <button
                  className="icon-button"
                  aria-label="Previous page"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft size={20} />
                </button>
                <span>Page {page}</span>
                <button
                  className="icon-button"
                  aria-label="Next page"
                  disabled={page * 10 >= data.total}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
      <p className="footnote">
        <ShieldCheck size={16} /> Account changes take effect on the next
        request. Disabling an account signs them out.
      </p>
      {editor && (
        <StaffEditor
          member={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setVersion((value) => value + 1);
            setSuccess(
              editor === "new"
                ? "Team member added. Share their setup link to finish."
                : "Team member updated.",
            );
          }}
        />
      )}
    </>
  );
}
