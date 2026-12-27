import { DataTypes, Model } from 'sequelize';
import type { CreationOptional, InferAttributes, InferCreationAttributes, Sequelize } from 'sequelize';

const tokenPurposes = ['SETUP', 'PASSWORD_RESET'] as const;
export type StaffAccessTokenPurpose = (typeof tokenPurposes)[number];

export function defineStaffAccessToken(sequelize: Sequelize) {
  class StaffAccessToken extends Model<InferAttributes<StaffAccessToken>, InferCreationAttributes<StaffAccessToken>> {
    declare id: CreationOptional<string>;
    declare staffId: string;
    declare purpose: StaffAccessTokenPurpose;
    declare tokenHash: Buffer;
    declare createdByStaffId: string | null;
    declare createdAt: CreationOptional<Date>;
    declare expiresAt: Date;
    declare usedAt: Date | null;
    declare revokedAt: Date | null;
  }

  return StaffAccessToken.init({
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    staffId: { type: DataTypes.UUID, allowNull: false },
    purpose: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: { isIn: [tokenPurposes] },
    },
    tokenHash: { type: DataTypes.BLOB, allowNull: false, unique: true },
    createdByStaffId: { type: DataTypes.UUID, allowNull: true },
    createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    usedAt: { type: DataTypes.DATE, allowNull: true },
    revokedAt: { type: DataTypes.DATE, allowNull: true },
  }, {
    sequelize,
    tableName: 'staff_access_tokens',
    updatedAt: false,
    underscored: true,
    indexes: [
      { fields: ['expires_at'] },
      {
        name: 'staff_access_tokens_open_staff_purpose',
        fields: ['staff_id', 'purpose'],
        unique: true,
        where: { used_at: null, revoked_at: null },
      },
    ],
    validate: {
      expiresAfterCreation(this: StaffAccessToken) {
        if (this.expiresAt <= this.createdAt) {
          throw new Error('Access token expiry must follow creation.');
        }
      },
      usedOrRevoked(this: StaffAccessToken) {
        if (this.usedAt && this.revokedAt) {
          throw new Error('An access token cannot be both used and revoked.');
        }
      },
    },
  });
}
