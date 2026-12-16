import { useWorkspace } from '@/context/WorkspaceContext';
import { PageHeader, Toolbar, Empty } from '@/components/Page';
import { notes, stage } from '@/utils/orders';
import { Ticket } from './Ticket';
import type { Order } from '@/types/staff';
import { useState } from 'react';

export function OrdersPage() {
  const { role, can, page, orders, match, open } = useWorkspace();
  const kitchen = role === 'KITCHEN';
  const [filter, select] = useState(kitchen ? 'Active' : 'Open');
  const active = (o: Order) => !['SERVED', 'REJECTED'].includes(stage(o));
  const requested = orders.filter(notes);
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
        o.request ?? '',
        ...o.items.flatMap((i) => [i.name, i.note ?? '']),
      ),
  );
  if (kitchen && filter !== 'All')
    shown.sort((a, b) => Date.parse(a.decidedAt!) - Date.parse(b.decidedAt!));

  const title = page === 'Requests' ? 'Guest requests' : kitchen ? 'Kitchen display' : 'Order board';
  const subtitle =
    page === 'Requests'
      ? 'Order notes and preparation instructions.'
      : kitchen
        ? 'Track approved dishes through preparation and service.'
        : orders.filter((o) => o.decision === 'PENDING').length +
          ' awaiting approval · ' +
          orders.filter((o) => o.items.some((i) => i.status === 'READY')).length +
          ' ready to serve';
  return (
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        action={page === 'Orders' && can('newOrder') ? 'New order' : undefined}
        onClick={() => open({ type: 'order' })}
      />
      <Toolbar placeholder="Table, order or dish">
        {filters.map((f) => (
          <button key={f} className={filter === f ? 'chosen' : ''} onClick={() => select(f)}>
            {f}
            <span>{queue.filter((o) => matches(o, f)).length}</span>
          </button>
        ))}
      </Toolbar>
      {shown.length ? (
        <div className="grid">
          {shown.map((o) => (
            <Ticket key={o.id} order={o} />
          ))}
        </div>
      ) : (
        <Empty />
      )}
    </>
  );
}
