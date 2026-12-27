import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Check, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { api, body } from "../api";
import { useAuth } from "../auth";
import {
  Avatar,
  ErrorBox,
  PageTitle,
  PasswordField,
  roleName,
  Status,
  Success,
} from "../components/ui";

export function ProfilePage() {
  const { staff, refresh, endSession, signOut } = useAuth();
  const [draftName, setName] = useState<string | null>(null);
  const name = draftName ?? staff!.displayName;
  const [error, setError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (name !== staff!.displayName) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [name, staff]);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api("/auth/me", {
        method: "PATCH",
        body: body({ displayName: name.trim() }),
      });
      await refresh();
      setName(null);
      setSuccess("Your profile is up to date.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    const data = new FormData(event.currentTarget);
    if (data.get("newPassword") !== data.get("confirmPassword")) {
      setPasswordError(
        "The new passwords don’t match. Please enter the same password in both fields.",
      );
      return;
    }
    if (
      !window.confirm(
        "Save your new password? You will be signed out on all devices and need to sign in again.",
      )
    )
      return;
    setPasswordBusy(true);
    try {
      await api("/auth/change-password", {
        method: "POST",
        body: body({
          currentPassword: data.get("currentPassword"),
          newPassword: data.get("newPassword"),
        }),
      });
      endSession(
        "Your password has been changed. Sign in with your new password.",
      );
    } catch (error) {
      setPasswordError((error as Error).message);
    } finally {
      setPasswordBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="YOUR OWN LITTLE CORNER"
        title="Your profile."
        description="Keep your details current and your account secure."
      />
      <div className="profile-layout">
        <aside className="panel profile-card">
          <Avatar name={staff!.displayName} />
          <h2>{staff!.displayName}</h2>
          <p>{staff!.email}</p>
          <Status status={staff!.status} />
          <div className="role-tags">
            {staff!.roles.map((role) => (
              <span className="role-tag" key={role}>
                {roleName(role)}
              </span>
            ))}
          </div>
          <div className="profile-access">
            <ShieldCheck size={20} />
            <p>
              Your admin manages your roles and access. Contact them if you need
              a change.
            </p>
          </div>
          <button
            className="button secondary full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await signOut();
              } catch (error) {
                setError((error as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <LogOut size={18} />
            Sign out of this device
          </button>
        </aside>
        <div className="stack">
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Personal details</h2>
                <p>What your team sees when working with you.</p>
              </div>
            </div>
            <form className="panel-content" onSubmit={save}>
              <fieldset disabled={busy}>
                <ErrorBox message={error} />
                {success && <Success>{success}</Success>}
                <label className="field">
                  Full name
                  <input
                    required
                    maxLength={100}
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      setSuccess("");
                    }}
                    autoComplete="name"
                  />
                </label>
                <label className="field">
                  Work email
                  <input value={staff!.email} readOnly type="email" />
                  <small>
                    Ask your admin if your sign-in email needs changing.
                  </small>
                </label>
                <button
                  className="button primary"
                  disabled={busy || name.trim() === staff!.displayName}
                >
                  <Check size={18} />
                  {busy ? "Saving…" : "Save details"}
                </button>
              </fieldset>
            </form>
          </section>
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Password & security</h2>
                <p>Choose a password that’s easy for you to remember.</p>
              </div>
              <KeyRound size={23} />
            </div>
            <form className="panel-content" onSubmit={changePassword}>
              <fieldset disabled={passwordBusy}>
                <ErrorBox message={passwordError} />
                <input
                  className="sr-only"
                  name="username"
                  autoComplete="username"
                  value={staff!.email}
                  readOnly
                  tabIndex={-1}
                />
                <PasswordField
                  name="currentPassword"
                  label="Current password"
                />
                <PasswordField name="newPassword" label="New password" isNew />
                <PasswordField
                  name="confirmPassword"
                  label="Confirm new password"
                  isNew
                />
                <p className="small muted">
                  Changing your password signs you out on every device.
                </p>
                <button className="button secondary" disabled={passwordBusy}>
                  <KeyRound size={18} />
                  {passwordBusy ? "Updating…" : "Update password"}
                </button>
              </fieldset>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}
