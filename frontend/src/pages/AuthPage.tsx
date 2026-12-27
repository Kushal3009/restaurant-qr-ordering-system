import { useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChefHat,
  ClipboardCheck,
  Users,
  Utensils,
} from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { api, body } from "../api";
import { useAuth } from "../auth";
import { Brand, ErrorBox, PasswordField, Success } from "../components/ui";

export function AuthPage({ setup = false }: { setup?: boolean }) {
  const { staff, signIn, notice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [token, setToken] = useState(
    () => new URLSearchParams(location.hash.slice(1)).get("token") || "",
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    if (setup && form.get("password") !== form.get("confirmPassword")) {
      setError(
        "The passwords don’t match. Enter the same password in both fields.",
      );
      return;
    }
    setBusy(true);
    try {
      if (setup) {
        await api(
          "/auth/complete-setup",
          {
            method: "POST",
            body: body({ token: token.trim(), password: form.get("password") }),
          },
          false,
        );
        setToken("");
        navigate("/setup", { replace: true });
        setDone(true);
      } else {
        await signIn(String(form.get("email")), String(form.get("password")));
        const next = (location.state as { from?: string } | null)?.from;
        navigate(next?.startsWith("/") && !next.startsWith("//") ? next : "/", {
          replace: true,
        });
      }
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (staff && !setup) return <Navigate to="/" replace />;
  return (
    <div className="auth-page">
      <aside className="auth-story">
        <Brand />
        <div className="story-content">
          <span className="eyebrow">GOOD SERVICE STARTS TOGETHER</span>
          <h1>
            A little less rush.
            <br />
            <em>A lot more flow.</em>
          </h1>
          <p>One simple space for the people who make every service happen.</p>
          <div className="table-art" aria-hidden="true">
            <span className="art-label">A PLACE FOR EVERYONE</span>
            <div className="plate">
              <Utensils size={65} strokeWidth={1} />
            </div>
            <span className="art-note note-one">
              <ChefHat size={18} /> In the kitchen
            </span>
            <span className="art-note note-two">
              <Users size={18} /> On the floor
            </span>
            <span className="art-note note-three">
              <ClipboardCheck size={18} /> Behind the scenes
            </span>
          </div>
        </div>
        <p className="story-footer">
          Made for your team. Ready for your next shift.
        </p>
      </aside>
      <main className="auth-main">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        <div className="auth-form-wrap">
          <span className="eyebrow">YOUR RESTAURANT, WORKING TOGETHER</span>
          <h2>
            {done
              ? "You’re all set."
              : setup
                ? "Make yourself at home."
                : "Welcome to your shift."}
          </h2>
          <p className="muted">
            {done
              ? "Your password is saved. Sign in to open your workspace."
              : setup
                ? "Set your password to join the team or recover your account."
                : "Sign in to your restaurant workspace."}
          </p>
          {done ? (
            <>
              <Success>
                Account setup complete. Your password is ready to use.
              </Success>
              <Link to="/login" className="button primary full">
                Go to sign in <ArrowRight size={19} />
              </Link>
            </>
          ) : (
            <form onSubmit={submit}>
              <fieldset disabled={busy}>
                {notice && !setup && <Success>{notice}</Success>}
                <ErrorBox message={error} />
                {setup ? (
                  <label className="field">
                    Setup or recovery token
                    <input
                      name="token"
                      value={token}
                      onChange={(event) => setToken(event.target.value)}
                      required
                      autoComplete="off"
                      spellCheck={false}
                      pattern="[A-Za-z0-9_-]{43}"
                    />
                    <small>Use the token or link shared by your admin.</small>
                  </label>
                ) : (
                  <label className="field">
                    Work email
                    <input
                      name="email"
                      type="email"
                      autoComplete="username"
                      placeholder="you@restaurant.com"
                      maxLength={254}
                      required
                    />
                  </label>
                )}
                <PasswordField isNew={setup} />
                {setup && (
                  <PasswordField
                    label="Confirm password"
                    name="confirmPassword"
                    isNew
                  />
                )}
                <button className="button primary full" disabled={busy}>
                  {busy
                    ? "Please wait…"
                    : setup
                      ? "Save my password"
                      : "Sign in to workspace"}
                  <ArrowRight size={19} />
                </button>
              </fieldset>
            </form>
          )}
          {!done && (
            <div className="auth-help">
              {setup ? (
                <Link to="/login">
                  <ArrowLeft size={16} /> Back to sign in
                </Link>
              ) : (
                <>
                  <p>First time here or need a new password?</p>
                  <Link to="/setup">
                    Use a setup or recovery token <ArrowRight size={15} />
                  </Link>
                  <small>Ask your restaurant admin for an access link.</small>
                </>
              )}
            </div>
          )}
          <div className="auth-bottom">
            <span className="tiny-dot" /> A dedicated workspace for restaurant
            staff
          </div>
        </div>
      </main>
    </div>
  );
}
