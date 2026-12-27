import { DataTypes, Model } from 'sequelize';
import type { CreationOptional, InferAttributes, InferCreationAttributes, Sequelize } from 'sequelize';

const staffStatuses = ['INVITED', 'ACTIVE', 'DISABLED'] as const;
export type StaffStatus = (typeof staffStatuses)[number];

export function defineStaffAccount(sequelize: Sequelize) {
  class StaffAccount extends Model<InferAttributes<StaffAccount>, InferCreationAttributes<StaffAccount>> {
    declare id: CreationOptional<string>;
    declare email: string;
    declare displayName: string;
    declare passwordHash: string | null;
    declare status: StaffStatus;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
  }

  return StaffAccount.init({
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    email: {
      type: DataTypes.TEXT,
      allowNull: false,
      unique: true,
      set(value: string) {
        this.setDataValue('email', typeof value === 'string' ? value.trim().toLowerCase() : value);
      },
      validate: { isEmail: true },
    },
    displayName: { type: DataTypes.TEXT, allowNull: false },
    passwordHash: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: { isIn: [staffStatuses] },
    },
    createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, {
    sequelize,
    tableName: 'staff_accounts',
    underscored: true,
    validate: {
      activeAccountHasPassword(this: StaffAccount) {
        if (this.status === 'ACTIVE' && !this.passwordHash) {
          throw new Error('An active staff account requires a password hash.');
        }
      },
    },
  });
}
