import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
  Users,
  Utensils,
  X,
} from "lucide-react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { useAuth } from "./auth";
import {
  Avatar,
  Brand,
  ErrorBox,
  Loading,
  Modal,
  roleName,
} from "./components/ui";
import { AuthPage } from "./pages/AuthPage";
import { OverviewPage } from "./pages/OverviewPage";
import { ProfilePage } from "./pages/ProfilePage";
import { RolesPage } from "./pages/RolesPage";
import { TeamPage } from "./pages/TeamPage";
import { MenuSettingsPage } from "./pages/MenuSettingsPage";

function Workspace() {
  const { staff, loading, connectionError, refresh, signOut } = useAuth();
  const location = useLocation();
  const [menu, setMenu] = useState(false);
  const [mobile, setMobile] = useState(
    () => window.matchMedia("(max-width: 700px)").matches,
  );
  const sidebar = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 700px)");
    const update = () => setMobile(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!menu || !mobile) return;
    const getButtons = () =>
      Array.from(
        sidebar.current?.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled])",
        ) || [],
      ).filter((element) => element.offsetParent !== null);
    getButtons()[0]?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenu(false);
      }
      if (event.key !== "Tab") return;
      const buttons = getButtons();
      const first = buttons[0];
      const last = buttons.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("keydown", keyboard);
      document.body.style.overflow = previousOverflow;
      menuButton.current?.focus();
    };
  }, [menu, mobile]);
  const [help, setHelp] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  if (loading)
    return (
      <div className="startup">
        <Brand />
        <Loading />
      </div>
    );
  if (!staff && connectionError)
    return (
      <div className="startup">
        <Brand />
        <ErrorBox message={connectionError} />
        <button className="button primary" onClick={() => void refresh()}>
          Try connecting again
        </button>
      </div>
    );
  if (!staff)
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  const isAdmin = staff.roles.includes("ADMIN");
  const path = location.pathname.replace(/\/$/, "") || "/";
  const allowed =
    path === "/" ||
    path === "/profile" ||
    (isAdmin && ["/team", "/roles", "/menu-settings"].includes(path));
  const nav = [
    { to: "/", label: "Overview", icon: LayoutDashboard },
    ...(isAdmin
      ? [
          { to: "/team", label: "Team members", icon: Users },
          { to: "/roles", label: "Roles & access", icon: ShieldCheck },
          { to: "/menu-settings", label: "Menu settings", icon: Utensils },
        ]
      : []),
    { to: "/profile", label: "My profile", icon: UserRound },
  ];
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to workspace
      </a>
      {menu && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside
        ref={sidebar}
        className={`sidebar ${menu ? "open" : ""}`}
        inert={mobile && !menu}
        aria-hidden={mobile && !menu ? true : undefined}
        role={mobile ? "dialog" : undefined}
        aria-modal={mobile && menu ? true : undefined}
        aria-label={mobile ? "Workspace navigation" : undefined}
      >
        <div className="sidebar-brand">
          <Brand />
          <button
            className="icon-button mobile-close"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          >
            <X size={22} />
          </button>
        </div>
        <div className="workspace-label">
          <span className="tiny-dot" />
          {isAdmin ? "Admin workspace" : "Staff workspace"}
        </div>
        <span className="sidebar-label">YOUR WORKSPACE</span>
        <nav aria-label="Main navigation">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              end
              to={item.to}
              onClick={() => setMenu(false)}
            >
              <item.icon size={20} strokeWidth={1.7} />
              <span>{item.label}</span>
              <ArrowRight className="nav-arrow" size={15} />
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="shift-note">
            <span>HERE FOR THE WHOLE TEAM</span>
            <p>
              A smoother service
              <br />
              starts with you.
            </p>
            <button
              onClick={() => {
                setHelp(true);
                setMenu(false);
              }}
            >
              Need a hand? <ArrowRight size={15} />
            </button>
          </div>
          <Link
            className="sidebar-person"
            to="/profile"
            onClick={() => setMenu(false)}
          >
            <Avatar small name={staff.displayName} />
            <span>
              <strong>{staff.displayName}</strong>
              <small>{staff.roles.map(roleName).join(" · ")}</small>
            </span>
          </Link>
          <button
            className="sidebar-signout"
            disabled={logoutBusy}
            onClick={async () => {
              setLogoutBusy(true);
              setLogoutError("");
              try {
                await signOut();
              } catch (error) {
                setLogoutError((error as Error).message);
              } finally {
                setLogoutBusy(false);
              }
            }}
          >
            <LogOut size={17} />
            {logoutBusy ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>
      <div className="workspace" inert={mobile && menu}>
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              ref={menuButton}
              aria-expanded={menu}
              onClick={() => setMenu(true)}
            >
              <Menu size={24} />
            </button>
            <span className="topbar-name">Your restaurant</span>
            <span className="topbar-divider">/</span>
            <span>
              {nav.find((item) => item.to === path)?.label || "Workspace"}
            </span>
          </div>
          <div className="topbar-right">
            <span className="staff-only">
              <span className="tiny-dot" /> Staff workspace
            </span>
            <button
              className="icon-button help-button"
              aria-label="Workspace help"
              onClick={() => setHelp(true)}
            >
              <CircleHelp size={21} />
            </button>
            <Link to="/profile" aria-label="Open my profile">
              <Avatar small name={staff.displayName} />
            </Link>
          </div>
        </header>
        <main id="main" className="main-content" tabIndex={-1}>
          <ErrorBox message={logoutError} />
          {connectionError && (
            <div className="connection-notice">
              <ErrorBox message={connectionError} />
              <button
                className="button secondary"
                onClick={() => void refresh()}
              >
                Reconnect
              </button>
            </div>
          )}
          {allowed ? (
            <>
              <div hidden={path !== "/"}>
                <OverviewPage active={path === "/"} />
              </div>
              {isAdmin && (
                <>
                  <div hidden={path !== "/team"}>
                    <TeamPage active={path === "/team"} />
                  </div>
                  <div hidden={path !== "/roles"}>
                    <RolesPage active={path === "/roles"} />
                  </div>
                  <div hidden={path !== "/menu-settings"}>
                    <MenuSettingsPage active={path === "/menu-settings"} />
                  </div>
                </>
              )}
              <div hidden={path !== "/profile"}>
                <ProfilePage />
              </div>
            </>
          ) : (
            <section className="not-found">
              <ShieldCheck size={40} />
              <h1>
                {["/team", "/roles", "/menu-settings"].includes(path)
                  ? "This space is for admins."
                  : "That page isn’t here."}
              </h1>
              <p>
                {["/team", "/roles", "/menu-settings"].includes(path)
                  ? "Your admin manages team accounts and permissions. Your own workspace is ready below."
                  : "Head back to your overview to find what you need."}
              </p>
              <Link className="button primary" to="/">
                <ArrowLeft size={18} />
                Back to my overview
              </Link>
            </section>
          )}
          <footer className="workspace-footer">
            <span>
              restaurant <i>·</i> Made for a better service.
            </span>
            <button className="text-button" onClick={() => setHelp(true)}>
              Workspace help
              <CircleHelp size={15} />
            </button>
          </footer>
        </main>
      </div>
      {help && (
        <Modal
          title="A little help, right here."
          onClose={() => setHelp(false)}
        >
          <div className="help-content">
            <h3>Getting around</h3>
            <p>
              Use the navigation to switch between screens. Your profile and
              permission drafts stay in place while you move around this
              workspace.
            </p>
            <h3>Can’t sign in?</h3>
            <p>
              Ask your restaurant admin for a setup or password recovery link.
              Open it, choose a password, then sign in with your work email.
            </p>
            {isAdmin && (
              <>
                <h3>Adding someone new</h3>
                <p>
                  Open Team members → Add team member. Enter their details,
                  choose their roles, and share the private setup link with
                  them.
                </p>
                <h3>Changing access</h3>
                <p>
                  Open a person’s details to edit their roles or disable their
                  account. Use Roles & access to change permissions for an
                  entire role.
                </p>
                <h3>Preparing your menu</h3>
                <p>
                  Open Menu settings to prepare categories, dishes, prices, and
                  availability. Save draft keeps this account’s draft in this
                  browser. It does not publish a live menu.
                </p>
              </>
            )}
            <h3>Orders, kitchen & billing</h3>
            <p>
              These operational screens will be added with their backend
              modules. Account management is available now.
            </p>
            <button
              className="button primary full"
              onClick={() => setHelp(false)}
            >
              Got it
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route path="/setup" element={<AuthPage key="setup" setup />} />
      <Route path="*" element={<Workspace />} />
    </Routes>
  );
}
