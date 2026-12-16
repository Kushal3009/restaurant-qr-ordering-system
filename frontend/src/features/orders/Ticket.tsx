import { useWorkspace } from '@/context/WorkspaceContext';
import { ops } from '@/services/workspace';
import { Clock3, Check, ConciergeBell, CookingPot, MessageSquareText, X } from 'lucide-react';
import { stage, total } from '@/utils/orders';
import { cash, elapsed, pretty } from '@/utils/format';
import type { Order } from '@/types/staff';
export function Ticket({ order: o }: { order: Order }) {
  const { role, can, act, open, busy: disabled } = useWorkspace();
  const kitchen = role === 'KITCHEN';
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
            ? i.status === 'QUEUED' && can('prepare')
              ? 'PREPARING'
              : i.status === 'PREPARING' && can('ready')
                ? 'READY'
                : ''
            : i.status === 'READY' && can('serve')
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
                can('prices') && <span>{cash(i.quantity * i.price!)}</span>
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
            {can('prices') && <b>{cash(total(o.items))}</b>}
          </div>
          {pending && (can('accept') || can('reject')) && (
            <div className="buttons">
              {can('reject') && (
                <button
                  className="reject"
                  disabled={disabled}
                  onClick={() => open({ type: 'reject', order: o })}
                >
                  <X />
                  Reject
                </button>
              )}
              {can('accept') && (
                <button
                  className="primary"
                  disabled={disabled || soldOut}
                  onClick={() => act(ops + '/orders/' + o.id + '/decision', { decision: 'ACCEPTED' })}
                >
                  <Check />
                  Accept
                </button>
              )}
            </div>
          )}
        </footer>
      )}
      {kitchen && pending && <footer>Waiting for approval</footer>}
    </article>
  );
}
