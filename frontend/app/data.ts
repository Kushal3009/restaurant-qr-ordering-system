export type User = {
  id: number;
  name: string;
  roles: string[];
  email: string;
  mustChange: boolean;
  active?: boolean;
};
export type Dish = {
  id: number;
  name: string;
  category: string;
  price: number;
  revision: number;
  available: boolean;
};
export type Line = {
  id: number;
  name: string;
  note: string;
  quantity: number;
  price?: number;
  status: string;
  available?: boolean;
};
export type Order = {
  id: number;
  table: number;
  createdAt: string;
  decidedAt: string | null;
  decision: string;
  request: string;
  rejection: string | null;
  items: Line[];
  visitId: number;
  state: string;
  billId: number | null;
  amount: number | null;
  method: string | null;
  issuedAt: string | null;
  paidAt: string | null;
};
export type Board = { orders: Order[]; dishes?: Dish[] };
export const ops = '/staff/operations';
export const pretty = (name: string) => name[0] + name.slice(1).toLowerCase();
export const cash = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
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
export async function api<T = unknown>(
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== 'GET') {
    const { csrf } = await api<{ csrf: string }>('/staff/auth/csrf');
    headers['X-CSRF-Token'] = csrf;
    headers['Content-Type'] = 'application/json';
  }
  let response: Response;
  try {
    response = await fetch('/api/v1' + path, {
      method,
      body: body ? JSON.stringify(body) : undefined,
      headers,
      cache: 'no-store',
      credentials: 'same-origin',
    });
  } catch {
    throw new Error('Cannot reach the restaurant server. Check the connection.');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && path !== '/staff/auth/login') location.replace('/staff/login');
    if (response.status === 403 && payload?.error?.code === 'CHANGE_REQUIRED')
      location.replace('/staff/account');
    throw new Error(payload?.error?.message || 'The service is unavailable. Try again.');
  }
  return payload.data;
}
