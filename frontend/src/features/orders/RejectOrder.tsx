import { useWorkspace } from '@/context/WorkspaceContext';
import { ops } from '@/services/workspace';
import type { Order } from '@/types/staff';
export function RejectOrder({ order }: { order: Order }) {
  const { act, busy } = useWorkspace();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void act(ops + '/orders/' + order.id + '/decision', {
          decision: 'REJECTED',
          reason: new FormData(e.currentTarget).get('reason'),
        });
      }}
    >
      <p>
        Table {order.table} · Order #{order.id}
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
}
