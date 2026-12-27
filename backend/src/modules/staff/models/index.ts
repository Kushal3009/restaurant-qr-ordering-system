import type { Sequelize } from 'sequelize';
import { definePermission } from './permission.ts';
import { defineRolePermission } from './role-permission.ts';
import { defineRole } from './role.ts';
import { defineStaffAccessToken } from './staff-access-token.ts';
import { defineStaffAccount } from './staff-account.ts';
import { defineStaffRole } from './staff-role.ts';
import { defineStaffSession } from './staff-session.ts';
import { defineStaffSetupState } from './staff-setup-state.ts';

export type { StaffAccessTokenPurpose } from './staff-access-token.ts';
export type { StaffStatus } from './staff-account.ts';

export function initializeModels(sequelize: Sequelize) {
  const StaffAccount = defineStaffAccount(sequelize);
  const Role = defineRole(sequelize);
  const Permission = definePermission(sequelize);
  const StaffRole = defineStaffRole(sequelize);
  const RolePermission = defineRolePermission(sequelize);
  const StaffSession = defineStaffSession(sequelize);
  const StaffAccessToken = defineStaffAccessToken(sequelize);
  const StaffSetupState = defineStaffSetupState(sequelize);

  const foreignKeyActions = { onDelete: 'RESTRICT', onUpdate: 'RESTRICT' };

  StaffRole.belongsTo(StaffAccount, { as: 'staff', foreignKey: 'staffId', ...foreignKeyActions });
  StaffRole.belongsTo(Role, { as: 'role', foreignKey: 'roleCode', ...foreignKeyActions });
  StaffRole.belongsTo(StaffAccount, { as: 'assignedBy', foreignKey: 'assignedByStaffId', ...foreignKeyActions });
  RolePermission.belongsTo(Role, { as: 'role', foreignKey: 'roleCode', ...foreignKeyActions });
  RolePermission.belongsTo(Permission, { as: 'permission', foreignKey: 'permissionCode', ...foreignKeyActions });
  RolePermission.belongsTo(StaffAccount, { as: 'grantedBy', foreignKey: 'grantedByStaffId', ...foreignKeyActions });

  StaffAccount.belongsToMany(Role, {
    as: 'roles',
    through: { model: StaffRole, unique: false },
    foreignKey: 'staffId',
    otherKey: 'roleCode',
    ...foreignKeyActions,
  });
  Role.belongsToMany(StaffAccount, {
    as: 'staffAccounts',
    through: { model: StaffRole, unique: false },
    foreignKey: 'roleCode',
    otherKey: 'staffId',
    ...foreignKeyActions,
  });
  Role.belongsToMany(Permission, {
    as: 'permissions',
    through: { model: RolePermission, unique: false },
    foreignKey: 'roleCode',
    otherKey: 'permissionCode',
    ...foreignKeyActions,
  });
  Permission.belongsToMany(Role, {
    as: 'roles',
    through: { model: RolePermission, unique: false },
    foreignKey: 'permissionCode',
    otherKey: 'roleCode',
    ...foreignKeyActions,
  });

  StaffSession.belongsTo(StaffAccount, { as: 'staff', foreignKey: 'staffId', ...foreignKeyActions });
  StaffAccessToken.belongsTo(StaffAccount, { as: 'staff', foreignKey: 'staffId', ...foreignKeyActions });
  StaffAccessToken.belongsTo(StaffAccount, { as: 'createdBy', foreignKey: 'createdByStaffId', ...foreignKeyActions });
  StaffSetupState.belongsTo(StaffAccount, { as: 'firstAdmin', foreignKey: 'firstAdminStaffId', ...foreignKeyActions });

  return {
    StaffAccount,
    Role,
    Permission,
    StaffRole,
    RolePermission,
    StaffSession,
    StaffAccessToken,
    StaffSetupState,
  };
}
