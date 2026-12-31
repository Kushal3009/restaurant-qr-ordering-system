import { Op, QueryTypes } from 'sequelize';
import type { Transaction } from 'sequelize';
import { editablePermissions } from '../database/defaults.ts';
import type { StaffConfig } from '../staff.config.ts';
import { StaffError } from '../staff.types.ts';
import type { StaffAccount, StaffDatabase, StaffIdentity, StaffProfile, StaffRoleCode } from '../staff.types.ts';
import type { CreateStaffInput, ListStaffInput, UpdateStaffInput } from '../validation/staff.validation.ts';
import { generateToken, hashPassword, hashToken, verifyPassword } from '../utilities/credentials.ts';

export function createStaffService(database: StaffDatabase, config: StaffConfig) {
  const { sequelize, models } = database;
  const { StaffAccount, StaffRole, Role, Permission, RolePermission, StaffSession, StaffAccessToken, StaffSetupState } = models;
  const dummyPasswordHash = hashPassword(generateToken());

  async function profile(account: StaffAccount, transaction?: Transaction): Promise<StaffProfile> {
    const assignments = await StaffRole.findAll({ where: { staffId: account.id }, transaction });
    const roles = assignments.map((assignment) => assignment.roleCode).sort();
    const grants = await RolePermission.findAll({ where: { roleCode: { [Op.in]: roles } }, transaction });
    return {
      id: account.id,
      email: account.email,
      displayName: account.displayName,
      status: account.status,
      roles,
      permissions: [...new Set(grants.map((grant) => grant.permissionCode))].sort(),
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  async function identity(sessionId: string, transaction?: Transaction): Promise<StaffIdentity> {
    const session = await StaffSession.findOne({
      where: { id: sessionId, revokedAt: null, expiresAt: { [Op.gt]: new Date() } },
      transaction,
    });
    const account = session && await StaffAccount.findByPk(session.staffId, { transaction });
    if (!account || account.status !== 'ACTIVE') throw new StaffError(401, 'Sign in to continue.');
    return { sessionId, staff: await profile(account, transaction) };
  }

  function requireAdmin(actor: StaffIdentity): void {
    if (!actor.staff.roles.includes('ADMIN')) throw new StaffError(403, 'Admin access is required.');
  }

  async function write<T>(operation: (transaction: Transaction) => Promise<T>): Promise<T> {
    return sequelize.transaction(async (transaction) => {
      // Every staff mutation takes this lock before checking accounts or tokens.
      // This also serializes changes to the last active admin across API processes.
      const state = await StaffSetupState.findByPk(1, { transaction, lock: transaction.LOCK.UPDATE });
      if (!state) throw new StaffError(503, 'Run the staff database migration before starting the API.');
      return operation(transaction);
    });
  }

  async function adminWrite<T>(sessionId: string, operation: (actor: StaffIdentity, transaction: Transaction) => Promise<T>): Promise<T> {
    return write(async (transaction) => {
      const actor = await identity(sessionId, transaction);
      requireAdmin(actor);
      return operation(actor, transaction);
    });
  }

  async function findAccount(id: string, transaction?: Transaction): Promise<StaffAccount> {
    const account = await StaffAccount.findByPk(id, { transaction });
    if (!account) throw new StaffError(404, 'Staff account was not found.');
    return account;
  }

  async function revokeSessions(staffId: string, transaction: Transaction): Promise<void> {
    await StaffSession.update({ revokedAt: new Date() }, { where: { staffId, revokedAt: null }, transaction });
  }

  async function revokeTokens(staffId: string, transaction: Transaction): Promise<void> {
    await StaffAccessToken.update({ revokedAt: new Date() }, {
      where: { staffId, usedAt: null, revokedAt: null }, transaction,
    });
  }

  async function issueToken(staffId: string, purpose: 'SETUP' | 'PASSWORD_RESET', createdByStaffId: string | null, transaction: Transaction) {
    await StaffAccessToken.update({ revokedAt: new Date() }, {
      where: { staffId, purpose, usedAt: null, revokedAt: null }, transaction,
    });
    const token = generateToken();
    const createdAt = new Date();
    const seconds = purpose === 'SETUP' ? config.setupSeconds : config.resetSeconds;
    const expiresAt = new Date(createdAt.getTime() + seconds * 1000);
    await StaffAccessToken.create({ staffId, purpose, tokenHash: hashToken(token), createdByStaffId, createdAt, expiresAt }, { transaction });
    return { token, purpose, expiresAt };
  }

  async function assignRoles(staffId: string, roles: StaffRoleCode[], assignedByStaffId: string | null, transaction: Transaction): Promise<void> {
    await StaffRole.destroy({ where: { staffId }, transaction });
    await StaffRole.bulkCreate(roles.map((roleCode) => ({ staffId, roleCode, assignedByStaffId })), { transaction });
  }

  async function preserveActiveAdmin(transaction: Transaction): Promise<void> {
    const result = await sequelize.query<{ count: number }>(`
      SELECT count(*)::integer AS count FROM staff_accounts a
      JOIN staff_roles r ON r.staff_id = a.id
      WHERE a.status = 'ACTIVE' AND r.role_code = 'ADMIN'
    `, { type: QueryTypes.SELECT, transaction });
    if (result[0].count === 0) throw new StaffError(409, 'At least one active admin must remain.');
  }

  return {
    // Reuse the staff mutation lock and recheck current access inside menu writes.
    adminTransaction: adminWrite,
    async bootstrap(input: { email: string; displayName: string }) {
      return write(async (transaction) => {
        const state = await StaffSetupState.findByPk(1, { transaction });
        if (state!.firstAdminStaffId || await StaffAccount.count({ transaction }) > 0) {
          throw new StaffError(409, 'Initial admin setup is already complete.');
        }
        const account = await StaffAccount.create({ ...input, status: 'INVITED' }, { transaction });
        await assignRoles(account.id, ['ADMIN'], null, transaction);
        const access = await issueToken(account.id, 'SETUP', null, transaction);
        await state!.update({ firstAdminStaffId: account.id, bootstrappedAt: new Date() }, { transaction });
        return { staff: await profile(account, transaction), access };
      });
    },

    async reissueBootstrap() {
      return write(async (transaction) => {
        const state = await StaffSetupState.findByPk(1, { transaction });
        if (!state!.firstAdminStaffId) throw new StaffError(409, 'Create the initial admin first.');
        const account = await findAccount(state!.firstAdminStaffId, transaction);
        if (account.status !== 'INVITED') throw new StaffError(409, 'The initial admin has already completed setup.');
        return { staff: await profile(account, transaction), access: await issueToken(account.id, 'SETUP', null, transaction) };
      });
    },

    async login(email: string, password: string) {
      const candidate = await StaffAccount.findOne({ where: { email } });
      const passwordHash = candidate?.passwordHash;
      const valid = await verifyPassword(passwordHash ?? await dummyPasswordHash, password);
      if (!valid || !candidate || candidate.status !== 'ACTIVE') throw new StaffError(401, 'Email or password is incorrect.');
      return write(async (transaction) => {
        const account = await findAccount(candidate.id, transaction);
        if (account.status !== 'ACTIVE' || account.passwordHash !== passwordHash) throw new StaffError(401, 'Email or password is incorrect.');
        const token = generateToken();
        const createdAt = new Date();
        const expiresAt = new Date(createdAt.getTime() + config.sessionSeconds * 1000);
        await StaffSession.create({ staffId: account.id, tokenHash: hashToken(token), createdAt, expiresAt }, { transaction });
        return { token, tokenType: 'Bearer', expiresAt, staff: await profile(account, transaction) };
      });
    },

    async authenticate(token: string): Promise<StaffIdentity> {
      const session = await StaffSession.findOne({ where: { tokenHash: hashToken(token) } });
      if (!session) throw new StaffError(401, 'Sign in to continue.');
      return identity(session.id);
    },

    async logout(sessionId: string): Promise<void> {
      await StaffSession.update({ revokedAt: new Date() }, { where: { id: sessionId, revokedAt: null } });
    },

    async completeSetup(token: string, password: string) {
      const passwordHash = await hashPassword(password);
      return write(async (transaction) => {
        const access = await StaffAccessToken.findOne({
          where: { tokenHash: hashToken(token), usedAt: null, revokedAt: null, expiresAt: { [Op.gt]: new Date() } }, transaction,
        });
        if (!access) throw new StaffError(400, 'The setup or reset token is invalid or expired.');
        const account = await findAccount(access.staffId, transaction);
        const expectedStatus = access.purpose === 'SETUP' ? 'INVITED' : 'ACTIVE';
        if (account.status !== expectedStatus) throw new StaffError(400, 'This account cannot use the setup or reset token.');
        await account.update({ passwordHash, status: 'ACTIVE' }, { transaction });
        await access.update({ usedAt: new Date() }, { transaction });
        await revokeTokens(account.id, transaction);
        await revokeSessions(account.id, transaction);
        return profile(account, transaction);
      });
    },

    async changePassword(sessionId: string, currentPassword: string, newPassword: string): Promise<void> {
      const actor = await identity(sessionId);
      const candidate = await findAccount(actor.staff.id);
      if (!candidate.passwordHash || !await verifyPassword(candidate.passwordHash, currentPassword)) {
        throw new StaffError(400, 'Current password is incorrect.');
      }
      if (currentPassword === newPassword) throw new StaffError(400, 'Choose a different password.');
      const passwordHash = await hashPassword(newPassword);
      await write(async (transaction) => {
        const current = await identity(sessionId, transaction);
        const account = await findAccount(current.staff.id, transaction);
        if (candidate.passwordHash !== account.passwordHash) throw new StaffError(409, 'Account credentials changed. Sign in again.');
        await account.update({ passwordHash }, { transaction });
        await revokeSessions(account.id, transaction);
        await revokeTokens(account.id, transaction);
      });
    },

    async updateProfile(sessionId: string, displayName: string) {
      return write(async (transaction) => {
        const actor = await identity(sessionId, transaction);
        const account = await findAccount(actor.staff.id, transaction);
        await account.update({ displayName }, { transaction });
        return profile(account, transaction);
      });
    },

    async listStaff(query: ListStaffInput) {
      const where = {
        ...(query.status && { status: query.status }),
        ...(query.search && { [Op.or]: [
          { email: { [Op.iLike]: `%${query.search.replace(/[\\%_]/g, '\\$&')}%` } },
          { displayName: { [Op.iLike]: `%${query.search.replace(/[\\%_]/g, '\\$&')}%` } },
        ] }),
      };
      const { rows, count } = await StaffAccount.findAndCountAll({
        where, order: [['createdAt', 'DESC'], ['id', 'DESC']],
        limit: query.limit, offset: (query.page - 1) * query.limit,
      });
      return { items: await Promise.all(rows.map((account) => profile(account))), total: count, page: query.page, limit: query.limit };
    },

    async getStaff(id: string) {
      return profile(await findAccount(id));
    },

    async createStaff(sessionId: string, input: CreateStaffInput) {
      return adminWrite(sessionId, async (actor, transaction) => {
        const account = await StaffAccount.create({ email: input.email, displayName: input.displayName, status: 'INVITED' }, { transaction });
        await assignRoles(account.id, input.roles, actor.staff.id, transaction);
        const access = await issueToken(account.id, 'SETUP', actor.staff.id, transaction);
        return { staff: await profile(account, transaction), access };
      });
    },

    async updateStaff(sessionId: string, id: string, input: UpdateStaffInput) {
      return adminWrite(sessionId, async (actor, transaction) => {
        const account = await findAccount(id, transaction);
        if (input.status === 'ACTIVE' && !account.passwordHash) {
          throw new StaffError(409, 'The staff member must complete account setup before activation.');
        }
        if (input.status === 'INVITED' && account.passwordHash) {
          throw new StaffError(409, 'An account that completed setup must use active or disabled status.');
        }
        const { roles, ...attributes } = input;
        await account.update(attributes, { transaction });
        if (roles) await assignRoles(id, roles, actor.staff.id, transaction);
        await preserveActiveAdmin(transaction);
        if (input.status === 'DISABLED') {
          await revokeSessions(id, transaction);
          await revokeTokens(id, transaction);
        }
        return profile(account, transaction);
      });
    },

    async resetAccess(sessionId: string, id: string) {
      return adminWrite(sessionId, async (actor, transaction) => {
        const account = await findAccount(id, transaction);
        if (account.status === 'DISABLED') throw new StaffError(409, 'Activate the account before resetting access.');
        await revokeSessions(id, transaction);
        const purpose = account.status === 'INVITED' ? 'SETUP' : 'PASSWORD_RESET';
        return { staff: await profile(account, transaction), access: await issueToken(id, purpose, actor.staff.id, transaction) };
      });
    },

    async listRoles() {
      const roles = await Role.findAll({ order: [['code', 'ASC']] });
      const permissions = await Permission.findAll({ order: [['code', 'ASC']] });
      const grants = await RolePermission.findAll();
      return {
        roles: roles.map((role) => ({ code: role.code, name: role.name,
          permissions: grants.filter((grant) => grant.roleCode === role.code).map((grant) => grant.permissionCode).sort(),
        })),
        permissions: permissions.map((permission) => ({ code: permission.code, description: permission.description, editable: editablePermissions.has(permission.code) })),
      };
    },

    async updatePermissions(sessionId: string, roleCode: StaffRoleCode, permissions: string[]) {
      return adminWrite(sessionId, async (actor, transaction) => {
        if (roleCode === 'ADMIN') throw new StaffError(403, 'Admin permissions are fixed.');
        if (permissions.some((permission) => !editablePermissions.has(permission))) {
          throw new StaffError(400, 'Only supported operational permissions can be assigned.');
        }
        await RolePermission.destroy({ where: { roleCode }, transaction });
        await RolePermission.bulkCreate(permissions.map((permissionCode) => ({ roleCode, permissionCode, grantedByStaffId: actor.staff.id })), { transaction });
        return { code: roleCode, permissions: [...permissions].sort() };
      });
    },
  };
}

export type StaffService = ReturnType<typeof createStaffService>;
