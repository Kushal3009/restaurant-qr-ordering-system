import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChefHat,
  ClipboardList,
  Clock3,
  Coffee,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  Utensils,
} from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { StaffList } from "../api";
import { useAuth } from "../auth";
import {
  Avatar,
  ErrorBox,
  Loading,
  PageTitle,
  roleName,
  Status,
} from "../components/ui";

export function OverviewPage({ active }: { active: boolean }) {
  const { staff } = useAuth();
  const isAdmin = staff!.roles.includes("ADMIN");
  const [summary, setSummary] = useState<{
    all: StaffList;
    active: number;
    invited: number;
    disabled: number;
  } | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!active || !isAdmin) return;
    const controller = new AbortController();
    setError("");
    setLoading(true);
    void Promise.all([
      api<StaffList>("/admin/staff?limit=5", { signal: controller.signal }),
      ...["ACTIVE", "INVITED", "DISABLED"].map((status) =>
        api<StaffList>(`/admin/staff?limit=1&status=${status}`, {
          signal: controller.signal,
        }),
      ),
    ])
      .then(([all, active, invited, disabled]) => {
        if (!controller.signal.aborted)
          setSummary({
            all,
            active: active.total,
            invited: invited.total,
            disabled: disabled.total,
          });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [active, isAdmin, version]);
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <>
      <PageTitle
        eyebrow="A GOOD SHIFT STARTS HERE"
        title={`${greeting}, ${staff!.displayName.split(" ")[0]}.`}
        description="A little organization. A smoother day for everyone."
        action={
          <span className="date-label">
            <Clock3 size={17} />
            {new Date().toLocaleDateString(undefined, {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
          </span>
        }
      />
      <section className="welcome-banner">
        <div>
          <span className="eyebrow">MADE FOR THE PEOPLE BEHIND THE PLATES</span>
          <h2>
            Good people.
            <br />
            <em>Great service.</em>
          </h2>
          <p>
            {isAdmin
              ? "Keep your team connected, their access clear, and your restaurant ready for its next great service."
              : "Your own space to stay connected with the team and keep your account ready for every shift."}
          </p>
          <Link to={isAdmin ? "/team" : "/profile"} className="button lime">
            {isAdmin ? "Take care of your team" : "Open my profile"}
            <ArrowRight size={18} />
          </Link>
        </div>
        <div className="service-art" aria-hidden="true">
          <div className="service-orbit orbit-one" />
          <div className="service-orbit orbit-two" />
          <div className="service-center">
            <Utensils size={57} strokeWidth={1} />
          </div>
          <span className="service-chip chip-one">
            <ChefHat size={20} />
            Kitchen
          </span>
          <span className="service-chip chip-two">
            <Coffee size={20} />
            Floor team
          </span>
          <span className="service-chip chip-three">
            <Check size={17} />
            Better together
          </span>
        </div>
      </section>
      {isAdmin ? (
        <>
          <ErrorBox message={error} />
          {loading && !summary ? (
            <Loading label="Getting your team overview…" />
          ) : (
            <div className="stats-grid">
              {[
                {
                  title: "Everyone on the team",
                  count: summary?.all.total,
                  icon: Users,
                  className: "green",
                  note: "Across all roles",
                },
                {
                  title: "Active accounts",
                  count: summary?.active,
                  icon: UserCheck,
                  className: "sage",
                  note: "Ready to sign in",
                },
                {
                  title: "Setup pending",
                  count: summary?.invited,
                  icon: Clock3,
                  className: "amber",
                  note: "Waiting to join the team",
                },
                {
                  title: "Disabled accounts",
                  count: summary?.disabled,
                  icon: ShieldCheck,
                  className: "stone",
                  note: "Access switched off",
                },
              ].map((stat) => (
                <div className="stat-card" key={stat.title}>
                  <span className={`stat-icon ${stat.className}`}>
                    <stat.icon size={21} />
                  </span>
                  <span>{stat.title}</span>
                  <strong>
                    {error || loading ? "—" : (stat.count ?? "—")}
                  </strong>
                  <small>{stat.note}</small>
                </div>
              ))}
            </div>
          )}
          <div className="overview-grid">
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Newest team members</h2>
                  <p>The latest people added to your restaurant.</p>
                </div>
                <button
                  className="icon-button"
                  aria-label="Refresh team overview"
                  disabled={loading}
                  onClick={() => setVersion((value) => value + 1)}
                >
                  <RefreshCw size={18} />
                </button>
              </div>
              {!error &&
                summary?.all.items.map((member) => (
                  <div className="recent-person" key={member.id}>
                    <div className="person">
                      <Avatar name={member.displayName} small />
                      <div>
                        <strong>{member.displayName}</strong>
                        <span>{member.roles.map(roleName).join(" · ")}</span>
                      </div>
                    </div>
                    <Status status={member.status} />
                  </div>
                ))}
              {error && (
                <p className="panel-content muted">
                  Couldn’t load the overview. Refresh to try again.
                </p>
              )}
              <Link className="panel-link" to="/team">
                View the whole team
                <ArrowRight size={17} />
              </Link>
            </section>
            <section className="panel quick-actions">
              <div className="panel-header">
                <div>
                  <h2>A few helpful shortcuts</h2>
                  <p>Less searching. More doing.</p>
                </div>
              </div>
              <Link to="/team?add=1">
                <span className="quick-icon">
                  <Plus size={21} />
                </span>
                <div>
                  <strong>Welcome a team member</strong>
                  <p>Create their account and setup link.</p>
                </div>
                <ArrowRight size={18} />
              </Link>
              <Link to="/roles">
                <span className="quick-icon">
                  <ShieldCheck size={21} />
                </span>
                <div>
                  <strong>Review team permissions</strong>
                  <p>The right tools for the right roles.</p>
                </div>
                <ArrowRight size={18} />
              </Link>
              <Link to="/profile">
                <span className="quick-icon">
                  <Users size={21} />
                </span>
                <div>
                  <strong>Look after your account</strong>
                  <p>Update your name or password.</p>
                </div>
                <ArrowRight size={18} />
              </Link>
            </section>
          </div>
        </>
      ) : (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Your workspace access</h2>
              <p>
                Based on your {staff!.roles.map(roleName).join(" and ")} role
                {staff!.roles.length > 1 ? "s" : ""}.
              </p>
            </div>
            <ShieldCheck size={23} />
          </div>
          <div className="access-groups">
            {[
              {
                prefix: "orders.",
                title: "Floor service",
                icon: ClipboardList,
              },
              { prefix: "kitchen.", title: "Kitchen", icon: ChefHat },
              { prefix: "menu.", title: "Menu", icon: Utensils },
              { prefix: "requests.", title: "Guest requests", icon: Coffee },
              { prefix: "billing.", title: "Billing", icon: Check },
            ]
              .filter((group) =>
                staff!.permissions.some((permission) =>
                  permission.startsWith(group.prefix),
                ),
              )
              .map((group) => (
                <div key={group.prefix}>
                  <group.icon size={24} />
                  <strong>{group.title}</strong>
                  <span className="tag">COMING LATER</span>
                  <p>
                    Your role has access. This workspace will be available when
                    the module is added.
                  </p>
                </div>
              ))}
            {!staff!.permissions.length && (
              <p>
                Your admin hasn’t assigned any operational access yet. You can
                still manage your profile.
              </p>
            )}
          </div>
        </section>
      )}
      <p className="footnote">
        <Utensils size={16} /> Built around the people who make every service
        happen.
      </p>
    </>
  );
}
