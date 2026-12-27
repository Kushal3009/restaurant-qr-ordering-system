import { DataTypes, Model } from 'sequelize';
import type { CreationOptional, InferAttributes, InferCreationAttributes, Sequelize } from 'sequelize';

export function defineStaffSetupState(sequelize: Sequelize) {
  class StaffSetupState extends Model<InferAttributes<StaffSetupState>, InferCreationAttributes<StaffSetupState>> {
    declare id: CreationOptional<1>;
    declare firstAdminStaffId: string | null;
    declare bootstrappedAt: Date | null;
  }

  return StaffSetupState.init({
    id: {
      type: DataTypes.SMALLINT,
      primaryKey: true,
      defaultValue: 1,
      validate: { equals: '1' },
    },
    firstAdminStaffId: { type: DataTypes.UUID, allowNull: true },
    bootstrappedAt: { type: DataTypes.DATE, allowNull: true },
  }, {
    sequelize,
    tableName: 'staff_setup_state',
    timestamps: false,
    underscored: true,
    validate: {
      bootstrapFieldsArePaired(this: StaffSetupState) {
        if ((this.firstAdminStaffId == null) !== (this.bootstrappedAt == null)) {
          throw new Error('The first admin and bootstrap timestamp must be set together.');
        }
      },
    },
  });
}
