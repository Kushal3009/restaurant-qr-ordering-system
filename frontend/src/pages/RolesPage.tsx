import { useEffect, useState } from "react";
import { Check, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react";
import { api, body } from "../api";
import type { RoleCode, RoleData } from "../api";
import { useAuth } from "../auth";
import {
  ErrorBox,
  Loading,
  PageTitle,
  roleName,
  Success,
} from "../components/ui";

const groups: Record<string, string> = {
  staff: "Staff accounts",
  roles: "Role management",
  orders: "Floor service",
  kitchen: "Kitchen",
  menu: "Menu",
  requests: "Guest requests",
  billing: "Billing & payments",
};
export function RolesPage({ active }: { active: boolean }) {
  const { refresh } = useAuth();
  const [data, setData] = useState<RoleData | null>(null);
  const [selected, setSelected] = useState<RoleCode>("MANAGER");
  const [drafts, setDrafts] = useState<Partial<Record<RoleCode, string[]>>>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setError("");
    void api<RoleData>("/admin/roles", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [active, version]);
  const role = data?.roles.find((role) => role.code === selected);
  const chosen = drafts[selected] || role?.permissions || [];
  const dirty =
    chosen.slice().sort().join() !== role?.permissions.slice().sort().join();
  const changedCount = role
    ? new Set(
        [...chosen, ...role.permissions].filter(
          (code) => chosen.includes(code) !== role.permissions.includes(code),
        ),
      ).size
    : 0;
  useEffect(() => {
    const dirtyAny = data?.roles.some(
      (role) =>
        drafts[role.code] &&
        drafts[role.code]!.slice().sort().join() !==
          role.permissions.slice().sort().join(),
    );
    if (!dirtyAny) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [drafts, data]);
  async function save() {
    if (
      !window.confirm(
        `Save ${changedCount} permission change${changedCount === 1 ? "" : "s"} for ${roleName(selected)}? This changes access for everyone with this role on their next request.`,
      )
    )
      return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const result = await api<{
        role: { code: RoleCode; permissions: string[] };
      }>(`/admin/roles/${selected}/permissions`, {
        method: "PATCH",
        body: body({ permissions: chosen }),
      });
      setData((previous) =>
        previous
          ? {
              ...previous,
              roles: previous.roles.map((item) =>
                item.code === selected
                  ? { ...item, permissions: result.role.permissions }
                  : item,
              ),
            }
          : null,
      );
      setDrafts((previous) => {
        const next = { ...previous };
        delete next[selected];
        return next;
      });
      setSuccess(`${roleName(selected)} permissions saved.`);
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="THE RIGHT ACCESS FOR EVERY ROLE"
        title="Room to do their best work."
        description="Choose what your managers and kitchen team can do."
      />
      <ErrorBox message={error} />
      {success && <Success>{success}</Success>}
      {!data ? (
        error ? (
          <button
            className="button secondary"
            onClick={() => setVersion((value) => value + 1)}
          >
            <RefreshCw size={18} />
            Try again
          </button>
        ) : (
          <Loading label="Loading roles and permissions…" />
        )
      ) : (
        <div className="permissions-layout">
          <aside className="role-sidebar">
            <span className="eyebrow">TEAM ROLES</span>
            {(["MANAGER", "KITCHEN", "ADMIN"] as RoleCode[]).map((code) => (
              <button
                key={code}
                className={selected === code ? "selected" : ""}
                onClick={() => {
                  setSelected(code);
                  setSuccess("");
                }}
                disabled={busy}
              >
                <ShieldCheck size={20} />
                <span>
                  {roleName(code)}
                  <small>
                    {code === "ADMIN"
                      ? "Full access · fixed"
                      : "Customizable access"}
                    {drafts[code] && " · Draft"}
                  </small>
                </span>
                {selected === code && <Check size={17} />}
              </button>
            ))}
            <p>
              People with more than one role get the combined permissions of
              their roles.
            </p>
          </aside>
          <section className="panel permission-panel">
            <div className="panel-header">
              <div>
                <h2>{roleName(selected)} permissions</h2>
                <p>
                  {selected === "ADMIN"
                    ? "Admin access is fixed to keep account management protected."
                    : "Changes apply to everyone assigned this role."}
                </p>
              </div>
              <span className="tag">{chosen.length} ENABLED</span>
            </div>
            <div className="permissions-body">
              {selected !== "ADMIN" && (
                <div className="notice info">
                  <ShieldCheck size={19} />
                  <span>
                    Account administration stays with admins. Operational
                    screens will use these permissions as they’re added.
                  </span>
                </div>
              )}
              {Object.entries(groups).map(([group, title]) => {
                const permissions = data.permissions.filter(
                  (permission) =>
                    permission.code.startsWith(`${group}.`) &&
                    (selected === "ADMIN" || permission.editable),
                );
                return permissions.length ? (
                  <fieldset
                    className="permission-group"
                    disabled={busy || selected === "ADMIN"}
                    key={group}
                  >
                    <legend>{title}</legend>
                    {permissions.map((permission) => (
                      <label className="permission-row" key={permission.code}>
                        <span>{permission.description}</span>
                        {selected === "ADMIN" ? (
                          <LockKeyhole size={17} />
                        ) : (
                          <input
                            type="checkbox"
                            checked={chosen.includes(permission.code)}
                            onChange={(event) => {
                              setSuccess("");
                              setDrafts((previous) => ({
                                ...previous,
                                [selected]: event.target.checked
                                  ? [...chosen, permission.code]
                                  : chosen.filter(
                                      (code) => code !== permission.code,
                                    ),
                              }));
                            }}
                          />
                        )}
                      </label>
                    ))}
                  </fieldset>
                ) : null;
              })}
            </div>
            {selected !== "ADMIN" && (
              <div className="sticky-actions">
                <span>
                  {dirty
                    ? `${changedCount} unsaved change${changedCount === 1 ? "" : "s"}`
                    : "All changes saved"}
                </span>
                <div>
                  <button
                    className="button secondary"
                    disabled={!dirty || busy}
                    onClick={() =>
                      setDrafts((previous) => {
                        const next = { ...previous };
                        delete next[selected];
                        return next;
                      })
                    }
                  >
                    Discard
                  </button>
                  <button
                    className="button primary"
                    disabled={!dirty || busy}
                    onClick={save}
                  >
                    <Check size={18} />
                    {busy ? "Saving…" : "Save permissions"}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
