import { DataTypes, Model } from 'sequelize';
import type { CreationOptional, InferAttributes, InferCreationAttributes, Sequelize } from 'sequelize';

export function defineStaffSession(sequelize: Sequelize) {
  class StaffSession extends Model<InferAttributes<StaffSession>, InferCreationAttributes<StaffSession>> {
    declare id: CreationOptional<string>;
    declare staffId: string;
    declare tokenHash: Buffer;
    declare createdAt: CreationOptional<Date>;
    declare expiresAt: Date;
    declare revokedAt: Date | null;
  }

  return StaffSession.init({
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    staffId: { type: DataTypes.UUID, allowNull: false },
    tokenHash: { type: DataTypes.BLOB, allowNull: false, unique: true },
    createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    revokedAt: { type: DataTypes.DATE, allowNull: true },
  }, {
    sequelize,
    tableName: 'staff_sessions',
    updatedAt: false,
    underscored: true,
    indexes: [{ fields: ['staff_id'] }, { fields: ['expires_at'] }],
    validate: {
      expiresAfterCreation(this: StaffSession) {
        if (this.expiresAt <= this.createdAt) {
          throw new Error('Session expiry must follow creation.');
        }
      },
    },
  });
}
