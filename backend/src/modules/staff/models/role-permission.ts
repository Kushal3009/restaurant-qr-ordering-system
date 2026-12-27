import { DataTypes, Model } from 'sequelize';
import type { CreationOptional, InferAttributes, InferCreationAttributes, Sequelize } from 'sequelize';

export function defineRolePermission(sequelize: Sequelize) {
  class RolePermission extends Model<InferAttributes<RolePermission>, InferCreationAttributes<RolePermission>> {
    declare roleCode: string;
    declare permissionCode: string;
    declare grantedAt: CreationOptional<Date>;
    declare grantedByStaffId: string | null;
  }

  return RolePermission.init({
    roleCode: { type: DataTypes.TEXT, allowNull: false, primaryKey: true },
    permissionCode: { type: DataTypes.TEXT, allowNull: false, primaryKey: true },
    grantedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    grantedByStaffId: { type: DataTypes.UUID, allowNull: true },
  }, {
    sequelize,
    tableName: 'role_permissions',
    timestamps: false,
    underscored: true,
    indexes: [{ fields: ['permission_code'] }],
  });
}
