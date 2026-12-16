import type { Feature, Section, Role } from '@/types/staff';
export const sections: Section[] = [
  'Orders',
  'Kitchen',
  'Requests',
  'Menu',
  'Billing',
  'Staff',
  'Access',
];
const gates: Record<Exclude<Section, 'Access'>, Feature> = {
  Orders: 'orders',
  Kitchen: 'kitchen',
  Requests: 'requests',
  Menu: 'menu',
  Billing: 'billing',
  Staff: 'staff',
};
export function visibleSections(role: Role, features: Feature[]) {
  return sections.filter((name) =>
    name === 'Access' ? role === 'ADMIN' : features.includes(gates[name]),
  );
}
