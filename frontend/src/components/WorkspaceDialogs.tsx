import { Modal } from './Modal';
import { useWorkspace } from '@/context/WorkspaceContext';
import { NewOrder } from '@/features/orders/NewOrder';
import { RejectOrder } from '@/features/orders/RejectOrder';
import { DishForm } from '@/features/menu/DishForm';
import { StaffForm } from '@/features/staff/StaffForm';
import { BillForm } from '@/features/billing/BillForm';
import type { Panel } from '@/types/staff';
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

function Content({ panel }: { panel: Panel }) {
  switch (panel.type) {
    case 'order':
      return <NewOrder />;
    case 'reject':
      return <RejectOrder order={panel.order} />;
    case 'edit':
      return <DishForm dish={panel.dish} />;
    case 'staff':
    case 'active':
      return <StaffForm panel={panel} />;
    default:
      return <BillForm panel={panel} />;
  }
}
export function WorkspaceDialogs() {
  const { panel, open, busy, error, temporary, setTemporary } = useWorkspace();
  return (
    <>
      {' '}
      {panel && (
        <Modal
          title={names[panel.type]}
          close={() => {
            if (!busy) open();
          }}
        >
          {error && <p role="alert">{error}</p>}
          <Content panel={panel} />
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
    </>
  );
}
