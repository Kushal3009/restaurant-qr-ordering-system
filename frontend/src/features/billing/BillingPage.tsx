import { useWorkspace } from '@/context/WorkspaceContext';
import { PageHeader, Toolbar, Empty } from '@/components/Page';
import { pretty, cash } from '@/utils/format';
import { stage, total } from '@/utils/orders';
import { useState } from 'react';
import type { Order } from '@/types/staff';
export function BillingPage() {
  const { can, orders, open, match, busy } = useWorkspace();
  const [filter, select] = useState('Unpaid');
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

  return (
    <>
      <PageHeader
        title="Table bills"
        subtitle="One bill per table visit. Confirm payment at the counter."
      />
      <Toolbar placeholder="Table or bill">
        {can('receipts') &&
          ['Unpaid', 'Paid', 'All'].map((f) => (
            <button key={f} className={filter === f ? 'chosen' : ''} onClick={() => select(f)}>
              {f}
            </button>
          ))}
      </Toolbar>
      {bills.length ? (
        <div className="grid">
          {bills.map((group) => {
            const v = group[0],
              ready = group.every((o) => stage(o) === 'SERVED'),
              items = group.filter((o) => o.decision === 'ACCEPTED').flatMap((o) => o.items);
            const permitted = can(
              v.state === 'OPEN' ? 'finalize' : v.state === 'BILLED' ? 'payment' : 'receipts',
            );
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
                  {permitted && (
                    <button
                      className="primary"
                      disabled={busy || !ready}
                      onClick={() =>
                        open({
                          type: v.state === 'OPEN' ? 'bill' : v.state === 'BILLED' ? 'pay' : 'receipt',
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
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty />
      )}
    </>
  );
}
