'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  X,
  Check,
  Plus,
  Minus,
  MessageSquareText,
  Clock3,
  CookingPot,
  ConciergeBell,
  Printer,
} from 'lucide-react';
import { cash, pretty, stage, total, ops, type Order, type Dish, type User } from './data';

export function Brand() {
  return (
    <div className="brand">
      <svg width="38" height="38" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <ellipse key={a} cx="20" cy="10" rx="4.2" ry="9" transform={'rotate(' + a + ' 20 20)'} />
        ))}
      </svg>
      Saffron
    </div>
  );
}
export function Modal({
  children,
  title,
  close,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="heading">
        <h2>{title}</h2>
        <button className="icon" onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export type Action = (url: string, body: unknown, method?: string) => Promise<void>;
export type Panel =
  | { type: 'order' }
  | { type: 'edit'; dish?: Dish }
  | { type: 'reject'; order: Order }
  | { type: 'pay' | 'bill' | 'receipt'; orders: Order[] }
  | { type: 'staff' }
  | { type: 'active'; user: User };
function elapsed(time: string) {
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(time)) / 60000));
  return mins < 1
    ? 'Just now'
    : mins < 60
      ? mins + ' min'
      : mins < 1440
        ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm'
        : new Date(time).toLocaleDateString('en-IN');
}
export function Ticket({
  order: o,
  kitchen,
  act,
  open,
  disabled,
}: {
  order: Order;
  kitchen: boolean;
  act: Action;
  open: (p: Panel) => void;
  disabled: boolean;
}) {
  const status = stage(o);
  const count = o.items.reduce((n, i) => n + i.quantity, 0);
  const pending = o.decision === 'PENDING';
  const soldOut = pending && o.items.some((i) => i.available === false);
  return (
    <article className={'ticket ' + status.toLowerCase()}>
      <header>
        <div>
          <h3>Table {o.table}</h3>
          <small>Order #{String(o.id).padStart(3, '0')}</small>
        </div>
        <div className="right">
          <span className={'badge ' + status}>{pretty(status)}</span>
          <small>
            <Clock3 />
            {elapsed((kitchen && o.decidedAt) || o.createdAt)}
          </small>
        </div>
      </header>
      <div className="lines">
        {o.items.map((i) => {
          const next = kitchen
            ? i.status === 'QUEUED'
              ? 'PREPARING'
              : i.status === 'PREPARING'
                ? 'READY'
                : ''
            : i.status === 'READY'
              ? 'SERVED'
              : '';
          return (
            <div className="item" key={i.id}>
              <b className="qty">{i.quantity}×</b>
              <div className="grow">
                <strong>{i.name}</strong>
                {i.note && <div className="annotation">{i.note}</div>}
                {pending && i.available === false && <div className="danger">Unavailable</div>}
                {o.decision === 'ACCEPTED' && (
                  <small className={'state ' + i.status}>{pretty(i.status)}</small>
                )}
              </div>
              {next ? (
                <button
                  className="compact"
                  disabled={disabled}
                  onClick={() =>
                    act(
                      ops + '/items/' + i.id + (kitchen ? '/prepare' : '/serve'),
                      kitchen ? { status: next } : {},
                    )
                  }
                >
                  {next === 'READY' ? <Check /> : next === 'SERVED' ? <ConciergeBell /> : <CookingPot />}
                  {next === 'PREPARING' ? 'Start' : next === 'READY' ? 'Ready' : 'Serve'}
                </button>
              ) : (
                !kitchen && <span>{cash(i.quantity * i.price!)}</span>
              )}
            </div>
          );
        })}
      </div>
      {o.request && (
        <div className="note">
          <MessageSquareText />
          <span>{o.request}</span>
        </div>
      )}
      {o.rejection && <div className="note decline">Rejected · {o.rejection}</div>}
      {!kitchen && (
        <footer>
          <div className="between">
            <small>
              {count} {count === 1 ? 'item' : 'items'}
            </small>
            <b>{cash(total(o.items))}</b>
          </div>
          {pending && (
            <div className="buttons">
              <button
                className="reject"
                disabled={disabled}
                onClick={() => open({ type: 'reject', order: o })}
              >
                <X />
                Reject
              </button>
              <button
                className="primary"
                disabled={disabled || soldOut}
                onClick={() => act(ops + '/orders/' + o.id + '/decision', { decision: 'ACCEPTED' })}
              >
                <Check />
                Accept
              </button>
            </div>
          )}
        </footer>
      )}
      {kitchen && pending && <footer>Waiting for approval</footer>}
    </article>
  );
}
export function NewOrder({ dishes, act, busy }: { dishes: Dish[]; act: Action; busy: boolean }) {
  const [items, setItems] = useState<{ dish: Dish; quantity: number; note: string }[]>([]);
  const [operationId] = useState(() => crypto.randomUUID());
  const [search, setSearch] = useState('');
  const replace = (index: number, quantity: number, note: string) =>
    setItems(
      items.map((i, j) => (j === index ? { ...i, quantity, note } : i)).filter((i) => i.quantity),
    );
  const stale = items.some(
    (i) => !dishes.some((d) => d.id === i.dish.id && d.available && d.revision === i.dish.revision),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void act(ops + '/orders', {
          operationId,
          table: Number(f.get('table')),
          request: f.get('request'),
          items: items.map((i) => ({
            dishId: i.dish.id,
            revision: i.dish.revision,
            quantity: i.quantity,
            note: i.note,
          })),
        });
      }}
    >
      <label>
        Table number
        <input type="number" name="table" min="1" max="999" placeholder="1–999" required />
      </label>
      <label>
        Find a dish
        <input
          type="search"
          placeholder="Search the menu"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="picker">
        {dishes
          .filter((d) => d.available && d.name.toLowerCase().includes(search.toLowerCase()))
          .map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setItems([...items, { dish: d, quantity: 1, note: '' }]);
                setSearch('');
              }}
            >
              <Plus />
              {d.name}
              <small>{cash(d.price)}</small>
            </button>
          ))}
        {!dishes.some((d) => d.available) && 'Add an available dish to the menu first.'}
      </div>
      {items.map(({ dish, quantity, note }, index) => (
        <div key={index}>
          <div className="between">
            <strong>{dish.name}</strong>
            <div className="inline">
              <button
                type="button"
                className="icon"
                aria-label="Remove one"
                onClick={() => replace(index, quantity - 1, note)}
              >
                <Minus />
              </button>
              {quantity}
              <button
                type="button"
                className="icon"
                disabled={quantity >= 50}
                aria-label="Add one"
                onClick={() => replace(index, quantity + 1, note)}
              >
                <Plus />
              </button>
            </div>
          </div>
          <input
            maxLength={180}
            aria-label={dish.name + ' note'}
            value={note}
            placeholder="Preparation note (optional)"
            onChange={(e) => replace(index, quantity, e.target.value)}
          />
        </div>
      ))}
      <label>
        Guest request
        <textarea name="request" placeholder="Anything else for the kitchen?" maxLength={400} />
      </label>
      {stale && <p role="alert">Menu changed. Remove affected dishes and add them again.</p>}
      <button className="primary" disabled={busy || !items.length || stale}>
        Send for approval · {cash(items.reduce((v, i) => v + i.dish.price * i.quantity, 0))}
      </button>
    </form>
  );
}
export function FormPanel({
  panel: p,
  dishes,
  act,
  busy,
}: {
  panel: Panel;
  dishes: Dish[];
  act: Action;
  busy: boolean;
}) {
  if (p.type === 'order') return <NewOrder {...{ dishes, act, busy }} />;
  if (p.type === 'reject')
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void act(ops + '/orders/' + p.order.id + '/decision', {
            decision: 'REJECTED',
            reason: new FormData(e.currentTarget).get('reason'),
          });
        }}
      >
        <p>
          Table {p.order.table} · Order #{p.order.id}
        </p>
        <label>
          Reason for rejection
          <textarea
            required
            maxLength={200}
            name="reason"
            placeholder="Explain what changed for the guest"
          />
        </label>
        <button className="reject" disabled={busy}>
          Reject order
        </button>
      </form>
    );
  if (p.type === 'edit') {
    const d = p.dish;
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void act(
            ops + '/dishes' + (d ? '/' + d.id : ''),
            {
              name: f.get('name'),
              category: f.get('category'),
              price: Math.round(Number(f.get('price')) * 100),
              available: f.has('available'),
              revision: d?.revision,
            },
            d ? 'PATCH' : 'POST',
          );
        }}
      >
        <label>
          Dish name
          <input name="name" required maxLength={90} defaultValue={d?.name} />
        </label>
        <label>
          Category
          <input required name="category" maxLength={40} defaultValue={d?.category} />
        </label>
        <label>
          Price (₹)
          <input
            required
            name="price"
            type="number"
            min="0.01"
            max="100000"
            step="0.01"
            defaultValue={d && d.price / 100}
          />
        </label>
        <label className="inline">
          <input type="checkbox" name="available" defaultChecked={d?.available ?? true} />
          Available to order
        </label>
        <button disabled={busy} className="primary">
          Save dish
        </button>
      </form>
    );
  }
  if (p.type === 'staff')
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void act('/admin/staff', {
            name: f.get('name'),
            email: f.get('email'),
            roles: f.getAll('role'),
          });
        }}
      >
        <label>
          Full name
          <input name="name" required maxLength={80} />
        </label>
        <label>
          Work email
          <input name="email" type="email" required />
        </label>
        <fieldset>
          <legend>Access</legend>
          {['ADMIN', 'MANAGER', 'KITCHEN'].map((r) => (
            <label className="inline" key={r}>
              <input name="role" value={r} type="checkbox" />
              {pretty(r)}
            </label>
          ))}
        </fieldset>
        <button disabled={busy} className="primary">
          Create account
        </button>
      </form>
    );
  if (p.type === 'active')
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void act('/admin/staff/' + p.user.id, { active: !p.user.active }, 'PATCH');
        }}
      >
        <p>
          {p.user.active ? 'Disable access and sign out' : 'Enable access for'} {p.user.name}?
        </p>
        <button disabled={busy} className="primary">
          Confirm
        </button>
      </form>
    );
  const visit = p.orders[0],
    items = p.orders.flatMap((o) => o.items);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void act(
          ops + '/visits/' + visit.visitId + (p.type === 'bill' ? '/bill' : '/payment'),
          p.type === 'bill' ? { expectedAmount: total(items) } : { method: f.get('method') },
        );
      }}
    >
      <div className="receipt">
        <h3>Saffron Kitchen · Table {visit.table}</h3>
        <small>
          {visit.billId ? 'Bill #' + visit.billId : 'Visit #' + visit.visitId} ·{' '}
          {visit.issuedAt ? new Date(visit.issuedAt).toLocaleString('en-IN') : 'Draft'}
        </small>
        {items.map((i) => (
          <div key={i.id} className="between">
            <span>
              {i.quantity} × {i.name}
            </span>
            <b>{cash(i.quantity * i.price!)}</b>
          </div>
        ))}
        <hr />
        <div className="between">
          <strong>Total</strong>
          <strong>{cash(visit.amount ?? total(items))}</strong>
        </div>
        {visit.method && <p>Paid at counter · {visit.method}</p>}
      </div>
      {p.type === 'pay' && (
        <>
          <label>
            Payment received by
            <select name="method" required>
              <option value="">Select method</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card at counter</option>
              <option value="UPI">UPI at counter</option>
            </select>
          </label>
          <label className="inline">
            <input required type="checkbox" />I verified receipt of the full amount.
          </label>
        </>
      )}
      {p.type === 'bill' && <p>Finalizing stops new orders for this visit.</p>}
      {p.type === 'receipt' ? (
        <button type="button" onClick={() => window.print()}>
          <Printer />
          Print receipt
        </button>
      ) : (
        <button disabled={busy} className="primary">
          {p.type === 'bill' ? 'Finalize bill' : 'Record payment'}
        </button>
      )}
    </form>
  );
}
