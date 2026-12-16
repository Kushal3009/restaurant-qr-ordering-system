'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ChefHat,
  ClipboardList,
  MessageSquareText,
  ReceiptText,
  BookOpen,
  Users,
  Plus,
  Search,
  RefreshCw,
  LockKeyhole,
  LogOut,
  UtensilsCrossed,
  Pencil,
  Eye,
  EyeOff,
  ChevronRight,
  Store,
} from 'lucide-react';
import { Brand, FormPanel, Modal, Ticket, type Panel } from './controls';
import { api, cash, notes, ops, pretty, stage, total, type User, type Board, type Order } from './data';

function errorText(e: unknown) {
  return e instanceof Error ? e.message : 'Unable to complete the request.';
}
export function Unavailable() {
  return (
    <main className="center">
      <h2>Cannot reach the restaurant</h2>
      <p>Check the API and database, then try again.</p>
      <a href="/staff">Try again</a>
    </main>
  );
}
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
async function signOut() {
  try {
    await api('/staff/auth/logout', {});
    location.replace('/staff/login');
  } catch (e) {
    window.alert(errorText(e));
  }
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
        await api('/staff/auth/change-password', values);
        location.replace('/staff/login?changed=1');
      } else {
        await api('/staff/auth/login', values);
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
const names = {
  order: 'New order',
  reject: 'Reject order',
  edit: 'Dish details',
  pay: 'Counter payment',
  bill: 'Review bill',
  receipt: 'Receipt',
  staff: 'New staff account',
  active: 'Change access',
};
export function StaffApp({ user, role }: { user: User; role: string }) {
  if (role === 'ACCOUNT') return <SignIn user={user} />;
  return <Workspace {...{ user, role }} />;
}
function Workspace({ user, role }: { user: User; role: string }) {
  const kitchen = role === 'KITCHEN';
  const [page, setPage] = useState(kitchen ? 'Kitchen' : 'Orders');
  const [board, setBoard] = useState<Board>(),
    [people, setPeople] = useState<User[]>([]);
  const [search, find] = useState(''),
    [filter, select] = useState(kitchen ? 'Active' : 'Open');
  const [panel, setPanel] = useState<Panel>(),
    [temporary, setTemporary] = useState('');
  const [error, setError] = useState(''),
    [fault, setFault] = useState(''),
    [busy, setBusy] = useState(false);
  const [updated, setUpdated] = useState<Date>();
  const revision = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++revision.current;
    try {
      const [snapshot, staff] = await Promise.all([
        api<Board>(ops + (kitchen ? '/kitchen' : '/board')),
        page === 'Staff' ? api<User[]>('/admin/staff') : Promise.resolve([]),
      ]);
      if (id !== revision.current) return;
      setBoard(snapshot);
      setPeople(staff);
      setFault('');
      setUpdated(new Date());
    } catch (e) {
      if (id === revision.current) {
        setBoard(undefined);
        setPeople([]);
        setPanel(undefined);
        setFault(errorText(e));
      }
    }
  }, [page, kitchen]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 5000);
    let last = Date.now();
    function active() {
      if (Date.now() - last >= 60000) {
        last = Date.now();
        void api('/staff/auth/me').catch(() => void refresh());
      }
    }
    window.addEventListener('focus', refresh);
    window.addEventListener('pointerdown', active);
    window.addEventListener('keydown', active);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pointerdown', active);
      window.removeEventListener('keydown', active);
    };
  }, [refresh]);
  function open(p?: Panel) {
    setError('');
    setPanel(p);
  }
  async function act(path: string, body: unknown, method?: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<{ temporaryPassword?: string }>(path, body, method);
      if (result.temporaryPassword) setTemporary(result.temporaryPassword);
      if (panel?.type === 'order') {
        select('Open');
        find('');
      }
      setPanel(undefined);
    } catch (e) {
      setError(errorText(e));
    } finally {
      await refresh();
      setBusy(false);
    }
  }
  const orders = board?.orders ?? [],
    dishes = board?.dishes ?? [];
  const query = search.toLowerCase().trim();
  const match = (...values: (number | string)[]) =>
    values.some((v) => String(v).toLowerCase().includes(query));
  const active = (o: Order) => !['SERVED', 'REJECTED'].includes(stage(o));
  const requested = orders.filter(notes);
  const nav = kitchen
    ? [
        { title: 'Kitchen', Icon: ChefHat },
        { title: 'Requests', Icon: MessageSquareText },
      ]
    : [
        { title: 'Orders', Icon: ClipboardList },
        { title: 'Requests', Icon: MessageSquareText },
        { title: 'Menu', Icon: BookOpen },
        { title: 'Billing', Icon: ReceiptText },
        ...(role === 'ADMIN' ? [{ title: 'Staff', Icon: Users }] : []),
      ];
  const queue = page === 'Requests' ? requested : orders;
  const filters = kitchen
    ? ['Active', 'Queued', 'Preparing', 'Ready', 'All']
    : ['Open', 'Pending', 'In kitchen', 'Ready', 'All'];
  function matches(o: Order, f: string) {
    const s = stage(o);
    if (kitchen && ['Queued', 'Preparing', 'Ready'].includes(f))
      return o.items.some((i) => i.status === f.toUpperCase());
    if (!kitchen && f === 'Ready') return o.items.some((i) => i.status === 'READY');
    if (f === 'All') return true;
    if (f === 'Open') return active(o);
    if (f === 'Active') return o.decision === 'ACCEPTED' && active(o);
    if (f === 'In kitchen') return ['QUEUED', 'PREPARING'].includes(s);
    return s === f.toUpperCase();
  }
  const shown = queue.filter(
    (o) =>
      matches(o, filter) &&
      match(
        'table ' + o.table,
        '#' + String(o.id).padStart(3, '0'),
        o.request,
        ...o.items.flatMap((i) => [i.name, i.note]),
      ),
  );
  if (kitchen && filter !== 'All')
    shown.sort((a, b) => Date.parse(a.decidedAt!) - Date.parse(b.decidedAt!));
  const tickets = ['Orders', 'Requests', 'Kitchen'].includes(page);
  const heading: Record<string, string> = {
    Orders: 'Order board',
    Kitchen: 'Kitchen display',
    Requests: 'Guest requests',
    Menu: 'Menu items',
    Billing: 'Table bills',
    Staff: 'Staff access',
  };
  const action: Record<string, string> = { Orders: 'New order', Menu: 'Add dish', Staff: 'Add staff' };
  const available = dishes.filter((d) => match(d.name, d.category));
  const staffList = people.filter((u) => match(u.name, u.email));
  const groups = new Map<number, Order[]>();
  for (const o of orders)
    if (o.decision !== 'REJECTED') {
      if (!groups.has(o.visitId)) groups.set(o.visitId, []);
      groups.get(o.visitId)!.push(o);
    }
  const bills = [...groups.values()].filter(
    ([o]) =>
      match('table ' + o.table, 'bill ' + (o.billId || '')) &&
      (filter === 'All' || (filter === 'Paid') === (o.state === 'PAID')),
  );
  const empty = (
    <div className="empty">
      <UtensilsCrossed />
      <h3>{search ? 'No matches' : 'Nothing here yet'}</h3>
      <p>
        {search
          ? 'Try a different search.'
          : page === 'Menu'
            ? 'Add your first dish to take orders.'
            : 'Updates appear here automatically.'}
      </p>
    </div>
  );
  return (
    <div className="shell">
      <aside>
        <Brand />
        <div className="location">
          <Store />
          <div>
            <b>Saffron Kitchen</b>
            <small>Restaurant</small>
          </div>
        </div>
        <div className="eyebrow">Workspace</div>
        <nav>
          {nav.map(({ title, Icon }) => (
            <button
              key={title}
              className={page === title ? 'selected' : ''}
              onClick={() => {
                setPage(title);
                select(title === 'Billing' ? 'Unpaid' : kitchen ? 'Active' : 'Open');
                find('');
                setError('');
              }}
            >
              <Icon />
              {title}
              {title === 'Orders' && orders.some((o) => o.decision === 'PENDING') && (
                <b>{orders.filter((o) => o.decision === 'PENDING').length}</b>
              )}
            </button>
          ))}
        </nav>
        <div className="bottom">
          {user.roles
            .filter((r) => r !== role)
            .map((r) => (
              <a href={'/staff/' + r.toLowerCase()} key={r}>
                <ArrowRight />
                Switch to {pretty(r)}
              </a>
            ))}
          <a href="/staff/account">
            <LockKeyhole />
            Change password
          </a>
          <button onClick={signOut}>
            <LogOut />
            Sign out
          </button>
        </div>
      </aside>
      <main className="workspace">
        <div className="topbar">
          <div className="crumb">
            <Store />
            Saffron Kitchen <ChevronRight />
            {page}
          </div>
          <div className="inline">
            {user.roles.length > 1 && (
              <select
                className="mobile-role"
                aria-label="Workspace"
                value={role}
                onChange={(e) => location.assign('/staff/' + e.target.value.toLowerCase())}
              >
                {user.roles.map((r) => (
                  <option key={r} value={r}>
                    {pretty(r)}
                  </option>
                ))}
              </select>
            )}
            <button className="sync" onClick={refresh} aria-label="Refresh orders">
              <i className={fault ? 'offline' : ''} />
              {fault ? 'Offline' : updated ? 'Live' : 'Connecting'}
              <RefreshCw />
            </button>
            <a href="/staff/account" className="profile">
              <b>{user.name[0].toUpperCase()}</b>
              <div>
                <strong>{user.name}</strong>
                <small>{pretty(role)}</small>
              </div>
            </a>
            <button className="icon mobile-exit" onClick={signOut} aria-label="Sign out">
              <LogOut />
            </button>
          </div>
        </div>
        <div className="content">
          <div className="heading title">
            <div>
              <h1>{heading[page]}</h1>
              <p>
                {page === 'Orders'
                  ? orders.filter((o) => o.decision === 'PENDING').length +
                    ' awaiting approval · ' +
                    orders.filter((o) => stage(o) === 'READY').length +
                    ' ready to serve'
                  : page === 'Kitchen'
                    ? 'Start approved dishes and mark them ready for service.'
                    : page === 'Requests'
                      ? 'Order notes and preparation instructions.'
                      : page === 'Billing'
                        ? 'One bill per table visit. Confirm payment at the counter.'
                        : page === 'Menu'
                          ? dishes.filter((d) => d.available).length +
                            ' available · ' +
                            dishes.filter((d) => !d.available).length +
                            ' unavailable'
                          : 'Manage accounts and restaurant access.'}
              </p>
            </div>
            {action[page] && (
              <button
                className="primary"
                disabled={!board || busy}
                onClick={() =>
                  open(
                    page === 'Orders'
                      ? { type: 'order' }
                      : page === 'Menu'
                        ? { type: 'edit' }
                        : { type: 'staff' },
                  )
                }
              >
                <Plus />
                {action[page]}
              </button>
            )}
          </div>
          <div className="tools">
            <div className="filters">
              {(tickets ? filters : page === 'Billing' ? ['Unpaid', 'Paid', 'All'] : []).map((f) => (
                <button key={f} className={filter === f ? 'chosen' : ''} onClick={() => select(f)}>
                  {f}
                  {tickets && <span>{queue.filter((o) => matches(o, f)).length}</span>}
                </button>
              ))}
            </div>
            <label className="search">
              <Search />
              <input
                aria-label="Search"
                type="search"
                placeholder={
                  tickets
                    ? 'Table, order or dish'
                    : page === 'Menu'
                      ? 'Dish or category'
                      : page === 'Staff'
                        ? 'Name or email'
                        : 'Table or bill'
                }
                value={search}
                onChange={(e) => find(e.target.value)}
              />
            </label>
          </div>
          {(fault || (!panel && error)) && <p role="alert">{fault || error}</p>}
          {!board && !fault && <p>Loading workspace…</p>}
          {board &&
            tickets &&
            (shown.length ? (
              <div className="grid">
                {shown.map((o) => (
                  <Ticket key={o.id} order={o} kitchen={kitchen} act={act} open={open} disabled={busy} />
                ))}
              </div>
            ) : (
              empty
            ))}
          {board &&
            page === 'Menu' &&
            (available.length ? (
              <div className="list">
                {available.map((d) => (
                  <div key={d.id} className="row">
                    <div className="grow">
                      <strong>{d.name}</strong>
                      <small>{d.category}</small>
                    </div>
                    <b>{cash(d.price)}</b>
                    <button
                      role="switch"
                      aria-checked={d.available}
                      aria-label={d.name + ' available'}
                      className="toggle"
                      disabled={busy}
                      onClick={() =>
                        act(
                          ops + '/dishes/' + d.id,
                          {
                            name: d.name,
                            price: d.price,
                            category: d.category,
                            revision: d.revision,
                            available: !d.available,
                          },
                          'PATCH',
                        )
                      }
                    >
                      <span>{d.available ? 'Available' : 'Unavailable'}</span>
                      <i />
                    </button>
                    <button
                      className="icon"
                      aria-label={'Edit ' + d.name}
                      onClick={() => open({ type: 'edit', dish: d })}
                    >
                      <Pencil />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              empty
            ))}
          {board &&
            page === 'Staff' &&
            (staffList.length ? (
              <div className="list">
                {staffList.map((u) => (
                  <div key={u.id} className="row">
                    <div className="grow">
                      <strong>{u.name}</strong>
                      <small>{u.email}</small>
                    </div>
                    <span>{u.roles.map(pretty).join(', ')}</span>
                    <button
                      className="compact"
                      disabled={busy || user.id === u.id}
                      onClick={() => open({ type: 'active', user: u })}
                    >
                      {u.active ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              empty
            ))}
          {board &&
            page === 'Billing' &&
            (bills.length ? (
              <div className="grid">
                {bills.map((group) => {
                  const v = group[0],
                    ready = group.every((o) => stage(o) === 'SERVED'),
                    items = group.filter((o) => o.decision === 'ACCEPTED').flatMap((o) => o.items);
                  return (
                    <article key={v.visitId} className="ticket">
                      <header>
                        <div>
                          <h3>Table {v.table}</h3>
                          <small>Visit #{v.visitId}</small>
                        </div>
                        <span className={'badge ' + v.state}>{pretty(v.state)}</span>
                      </header>
                      <div className="lines">
                        {items.map((i) => (
                          <div key={i.id} className="between">
                            <span>
                              {i.quantity} × {i.name}
                            </span>
                            <b>{cash(i.price! * i.quantity)}</b>
                          </div>
                        ))}
                        {!ready && <small>Finish order review and service before billing.</small>}
                      </div>
                      <footer>
                        <div className="between">
                          <span>Total</span>
                          <strong>{cash(v.amount ?? total(items))}</strong>
                        </div>
                        <button
                          className="primary"
                          disabled={busy || !ready}
                          onClick={() =>
                            open({
                              type:
                                v.state === 'OPEN' ? 'bill' : v.state === 'BILLED' ? 'pay' : 'receipt',
                              orders: group,
                            })
                          }
                        >
                          {v.state === 'OPEN'
                            ? 'Review bill'
                            : v.state === 'BILLED'
                              ? 'Take payment'
                              : 'View receipt'}
                        </button>
                      </footer>
                    </article>
                  );
                })}
              </div>
            ) : (
              empty
            ))}
        </div>
      </main>
      {panel && (
        <Modal
          title={names[panel.type]}
          close={() => {
            if (!busy) open();
          }}
        >
          {error && <p role="alert">{error}</p>}
          <FormPanel {...{ panel, dishes, act, busy }} />
        </Modal>
      )}
      {temporary && (
        <Modal title="Temporary password" close={() => setTemporary('')}>
          <p>
            Give this password to the new staff member privately. They must replace it at first sign-in.
          </p>
          <code>{temporary}</code>
        </Modal>
      )}
    </div>
  );
}
