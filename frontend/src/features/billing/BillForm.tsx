import { useWorkspace } from '@/context/WorkspaceContext';
import { ops } from '@/services/workspace';
import { Printer } from 'lucide-react';
import type { Panel } from '@/types/staff';
import { cash } from '@/utils/format';
import { total } from '@/utils/orders';
export function BillForm({ panel: p }: { panel: Extract<Panel, { type: 'bill' | 'pay' | 'receipt' }> }) {
  const { act, busy } = useWorkspace();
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
