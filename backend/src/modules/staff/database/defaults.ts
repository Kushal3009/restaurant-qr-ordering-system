export const defaultRoles = [
  { code: 'ADMIN', name: 'Admin' },
  { code: 'MANAGER', name: 'Manager' },
  { code: 'KITCHEN', name: 'Kitchen' },
];

export const administrativePermissions = {
  'staff.read': 'View staff accounts',
  'staff.create': 'Create staff accounts',
  'staff.update': 'Update staff accounts and roles',
  'staff.reset_access': 'Reset staff account access',
  'roles.read': 'View roles and permissions',
  'roles.edit_permissions': 'Update operational role permissions',
};

export const managerPermissions = {
  'orders.read': 'View orders',
  'orders.accept': 'Accept orders',
  'orders.reject': 'Reject orders',
  'orders.serve': 'Mark orders served',
  'requests.read': 'View customer requests',
  'requests.resolve': 'Resolve customer requests',
  'menu.read': 'View menu',
  'menu.set_availability': 'Set dish availability',
  'billing.finalize': 'Finalize bills',
  'billing.record_payment': 'Record payments',
  'billing.issue_receipt': 'Issue receipts',
};

export const kitchenPermissions = {
  'kitchen.read': 'View kitchen orders',
  'kitchen.mark_preparing': 'Mark items preparing',
  'kitchen.mark_ready': 'Mark items ready',
};

export const adminMenuPermissions = {
  'menu.create_dish': 'Create dishes',
  'menu.edit_dish': 'Edit dishes',
  'menu.change_price': 'Change dish prices',
};

export const allPermissions = {
  ...administrativePermissions,
  ...managerPermissions,
  ...kitchenPermissions,
  ...adminMenuPermissions,
};

export const editablePermissions = new Set([...Object.keys(managerPermissions), ...Object.keys(kitchenPermissions)]);
