import { api } from './api';
import type {
  AccessInfo,
  Board,
  Dish,
  Role,
  RoleSettings,
  Section,
  Snapshot,
  User,
} from '@/types/staff';
export const ops = '/staff/operations';
export const workspaceAccess = (role: Role) => api<AccessInfo>('/staff/workspaces/' + role);
export async function loadSection(role: Role, page?: Section): Promise<Snapshot> {
  const read = <T>(path: string) => api<T>(path, undefined, 'GET', role);
  switch (page) {
    case 'Access':
      return { settings: await read<RoleSettings[]>('/admin/features') };
    case 'Staff':
      return { people: await read<User[]>('/admin/staff') };
    case 'Menu':
      return { board: { orders: [], dishes: await read<Dish[]>(ops + '/menu') } };
    case 'Billing':
      return { board: await read<Board>(ops + '/billing') };
    case 'Kitchen':
    case 'Orders':
    case 'Requests':
      return { board: await read<Board>(ops + (role === 'KITCHEN' ? '/kitchen' : '/board')) };
    default:
      return {};
  }
}
export const mutate = (role: Role, path: string, body: unknown, method = 'POST') =>
  api<{ temporaryPassword?: string }>(path, body, method, role);
