import { DataTypes, Model } from 'sequelize';
import type { CreationOptional, InferAttributes, InferCreationAttributes, Sequelize } from 'sequelize';

export function defineStaffRole(sequelize: Sequelize) {
  class StaffRole extends Model<InferAttributes<StaffRole>, InferCreationAttributes<StaffRole>> {
    declare staffId: string;
    declare roleCode: string;
    declare assignedAt: CreationOptional<Date>;
    declare assignedByStaffId: string | null;
  }

  return StaffRole.init({
    staffId: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
    roleCode: { type: DataTypes.TEXT, allowNull: false, primaryKey: true },
    assignedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    assignedByStaffId: { type: DataTypes.UUID, allowNull: true },
  }, {
    sequelize,
    tableName: 'staff_roles',
    timestamps: false,
    underscored: true,
    indexes: [{ fields: ['role_code', 'staff_id'] }],
  });
}
