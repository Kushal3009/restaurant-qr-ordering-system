import type { Order, Line } from '@/types/staff';
export const total = (items: Line[]) => items.reduce((a, i) => a + (i.price ?? 0) * i.quantity, 0);
export function stage(o: Order) {
  if (o.decision !== 'ACCEPTED') return o.decision;
  const states = o.items.map((i) => i.status);
  if (states.every((s) => s === 'SERVED')) return 'SERVED';
  if (states.every((s) => s === 'READY' || s === 'SERVED')) return 'READY';
  if (states.every((s) => s === 'QUEUED')) return 'QUEUED';
  return 'PREPARING';
}
export const notes = (o: Order) => Boolean(o.request || o.items.some((i) => i.note));
