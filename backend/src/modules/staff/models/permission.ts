import { DataTypes, Model } from 'sequelize';
import type { InferAttributes, InferCreationAttributes, Sequelize } from 'sequelize';

export function definePermission(sequelize: Sequelize) {
  class Permission extends Model<InferAttributes<Permission>, InferCreationAttributes<Permission>> {
    declare code: string;
    declare description: string;
  }

  return Permission.init({
    code: { type: DataTypes.TEXT, primaryKey: true },
    description: { type: DataTypes.TEXT, allowNull: false },
  }, {
    sequelize,
    tableName: 'permissions',
    timestamps: false,
  });
}
