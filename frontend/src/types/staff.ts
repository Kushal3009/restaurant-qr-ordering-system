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
  price?: number;
  revision: number;
  available: boolean;
};
export type Line = {
  id: number;
  name: string;
  note?: string;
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
  request?: string;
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

export type Role = 'ADMIN' | 'MANAGER' | 'KITCHEN';
export type Feature =
  | 'orders'
  | 'newOrder'
  | 'accept'
  | 'reject'
  | 'serve'
  | 'kitchen'
  | 'prepare'
  | 'ready'
  | 'requests'
  | 'prices'
  | 'menu'
  | 'editDish'
  | 'changePrice'
  | 'availability'
  | 'addDish'
  | 'billing'
  | 'finalize'
  | 'payment'
  | 'receipts'
  | 'staff'
  | 'provision'
  | 'activate';
export type Section = 'Orders' | 'Requests' | 'Menu' | 'Billing' | 'Staff' | 'Kitchen' | 'Access';
export type FeatureSetting = {
  key: Feature;
  group: string;
  label: string;
  enabled: boolean;
  active: boolean;
  blockedBy: string[];
};
export type RoleSettings = { role: Role; version: number; features: FeatureSetting[] };
export type AccessInfo = { user: User; workspace: Role; features: Feature[] };
export type Snapshot = { board?: Board; people?: User[]; settings?: RoleSettings[] };
export type Action = (url: string, body: unknown, method?: string) => Promise<void>;
export type Panel =
  | { type: 'order' }
  | { type: 'edit'; dish?: Dish }
  | { type: 'reject'; order: Order }
  | { type: 'pay' | 'bill' | 'receipt'; orders: Order[] }
  | { type: 'staff' }
  | { type: 'active'; user: User };
