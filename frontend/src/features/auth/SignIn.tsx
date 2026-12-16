'use client';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Brand } from '@/components/Brand';
import { changePassword, signIn, signOut } from '@/services/auth';
import { errorText } from '@/utils/format';
import type { User } from '@/types/staff';
function Password({ name, label }: { name: string; label: string }) {
  const [visible, setVisible] = useState(false);
  const fresh = name === 'newPassword';
  return (
    <label>
      {label}
      <span className="password">
        <input
          type={visible ? 'text' : 'password'}
          autoComplete={fresh ? 'new-password' : 'current-password'}
          name={name}
          minLength={fresh ? 12 : 1}
          maxLength={128}
          placeholder={fresh ? 'At least 12 characters' : 'Enter your password'}
          required
        />
        <button
          type="button"
          className="icon"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}
export function SignIn({ user, changed = false }: { user?: User; changed?: boolean }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const values = Object.fromEntries(new FormData(e.currentTarget));
      if (user) {
        await changePassword(values);
        location.replace('/staff/login?changed=1');
      } else {
        await signIn(values);
        location.replace('/staff');
      }
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <section className="mural">
        <Brand />
        <div className="art" aria-hidden="true">
          <div className="sun" />
          <svg
            viewBox="0 0 480 368"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="5"
          >
            <path d="M36 300h408l-25 21H61zM69 299a171 171 0 0 1 342 0zM86 278h308M240 103v23M218 102a22 14 0 0 1 44 0zM124 244q21-57 75-74M45 337h390" />
            {[
              [105, 111],
              [366, 81],
              [412, 184],
              [46, 215],
            ].map(([x, y]) => (
              <path
                key={x}
                transform={'translate(' + x + ' ' + y + ')'}
                d="M0 -17Q2 -3 14 0Q2 2 0 17Q-2 2 -14 0Q-2 -3 0 -17Z"
              />
            ))}
            <path d="M198 75c-32-32 18-35 0-60M242 66c-30-28 18-34 0-57M283 75c-32-32 18-35 0-60" />
          </svg>
        </div>
        <div>
          <div className="eyebrow">Saffron Kitchen</div>
          <h1>
            From table
            <br />
            to kitchen.
          </h1>
        </div>
      </section>
      <section className="entry">
        <div>
          <div className="mobile-brand">
            <Brand />
          </div>
          <span className="eyebrow">{user ? 'Account security' : 'Staff portal'}</span>
          <h1>{user ? 'Change password' : 'Welcome back'}</h1>
          <p>
            {user
              ? user.mustChange
                ? 'Replace your temporary password to start your shift.'
                : 'Changing your password signs you out on all devices.'
              : 'Sign in to your restaurant workspace.'}
          </p>
          {!user && changed && (
            <p className="success">Password changed. Sign in with your new password.</p>
          )}
          <form onSubmit={submit}>
            {!user ? (
              <label>
                Work email
                <input
                  name="email"
                  type="email"
                  placeholder="you@restaurant.com"
                  autoComplete="username"
                  required
                />
              </label>
            ) : (
              <strong>{user.email}</strong>
            )}
            <Password
              name={user ? 'currentPassword' : 'password'}
              label={user ? 'Current password' : 'Password'}
            />
            {user && <Password name="newPassword" label="New password" />}
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              {busy ? 'Please wait…' : user ? 'Change password' : 'Sign in'}
              <ArrowRight />
            </button>
            {user &&
              (user.mustChange ? (
                <button type="button" onClick={signOut}>
                  Sign out
                </button>
              ) : (
                <a href="/staff">Back to workspace</a>
              ))}
          </form>
        </div>
      </section>
    </main>
  );
}
