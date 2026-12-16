'use client';
import { WorkspaceProvider, useWorkspace, type WorkspaceProps } from '@/context/WorkspaceContext';
import { OrdersPage } from '@/features/orders/OrdersPage';
import { MenuPage } from '@/features/menu/MenuPage';
import { BillingPage } from '@/features/billing/BillingPage';
import { StaffPage } from '@/features/staff/StaffPage';
import { AccessPage } from '@/features/access/AccessPage';
import { Sidebar, Topbar } from './WorkspaceHeader';
import { WorkspaceDialogs } from './WorkspaceDialogs';

function CurrentPage() {
  const { updated, page, fault, orderVersion, refresh } = useWorkspace();
  if (fault)
    return (
      <div className="empty">
        <p role="alert">{fault}</p>
        <button onClick={refresh}>Try again</button>
      </div>
    );
  if (!updated) return <p role="status">Loading workspace…</p>;
  switch (page) {
    case 'Orders':
    case 'Kitchen':
    case 'Requests':
      return <OrdersPage key={page + orderVersion} />;
    case 'Menu':
      return <MenuPage />;
    case 'Billing':
      return <BillingPage />;
    case 'Staff':
      return <StaffPage />;
    case 'Access':
      return <AccessPage />;
    default:
      return (
        <div className="empty">
          <h2>No features enabled</h2>
          <p>Ask the restaurant admin to enable access for your role.</p>
        </div>
      );
  }
}
function Body() {
  const { error, panel } = useWorkspace();
  return (
    <div className="shell">
      <Sidebar />
      <main className="workspace">
        <Topbar />
        <div className="content">
          {!panel && error && <p role="alert">{error}</p>}
          <CurrentPage />
        </div>
      </main>
      <WorkspaceDialogs />
    </div>
  );
}
export function Workspace(props: WorkspaceProps) {
  return (
    <WorkspaceProvider {...props}>
      <Body />
    </WorkspaceProvider>
  );
}
