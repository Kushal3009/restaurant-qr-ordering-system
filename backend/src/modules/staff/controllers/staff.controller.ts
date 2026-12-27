import type { Request, Response } from 'express';
import type { StaffService } from '../services/staff.service.ts';
import type { StaffIdentity } from '../staff.types.ts';
import {
  changePasswordSchema, completeSetupSchema, createStaffSchema, idSchema, listStaffSchema,
  loginSchema, roleSchema, updatePermissionsSchema, updateProfileSchema, updateStaffSchema,
} from '../validation/staff.validation.ts';

function sessionId(response: Response): string {
  return (response.locals.identity as StaffIdentity).sessionId;
}

export function createStaffController(service: StaffService) {
  return {
    async login(request: Request, response: Response) {
      const input = loginSchema.parse(request.body);
      response.json(await service.login(input.email, input.password));
    },
    async logout(_request: Request, response: Response) {
      await service.logout(sessionId(response));
      response.status(204).end();
    },
    me(_request: Request, response: Response) {
      response.json({ staff: (response.locals.identity as StaffIdentity).staff });
    },
    async updateProfile(request: Request, response: Response) {
      const input = updateProfileSchema.parse(request.body);
      response.json({ staff: await service.updateProfile(sessionId(response), input.displayName) });
    },
    async completeSetup(request: Request, response: Response) {
      const input = completeSetupSchema.parse(request.body);
      response.json({ staff: await service.completeSetup(input.token, input.password) });
    },
    async changePassword(request: Request, response: Response) {
      const input = changePasswordSchema.parse(request.body);
      await service.changePassword(sessionId(response), input.currentPassword, input.newPassword);
      response.status(204).end();
    },
    async listStaff(request: Request, response: Response) {
      response.json(await service.listStaff(listStaffSchema.parse(request.query)));
    },
    async getStaff(request: Request, response: Response) {
      response.json({ staff: await service.getStaff(idSchema.parse(request.params.id)) });
    },
    async createStaff(request: Request, response: Response) {
      const result = await service.createStaff(sessionId(response), createStaffSchema.parse(request.body));
      response.status(201).location(`/api/admin/staff/${result.staff.id}`).json(result);
    },
    async updateStaff(request: Request, response: Response) {
      response.json({ staff: await service.updateStaff(sessionId(response), idSchema.parse(request.params.id), updateStaffSchema.parse(request.body)) });
    },
    async resetAccess(request: Request, response: Response) {
      response.json(await service.resetAccess(sessionId(response), idSchema.parse(request.params.id)));
    },
    async listRoles(_request: Request, response: Response) {
      response.json(await service.listRoles());
    },
    async updatePermissions(request: Request, response: Response) {
      const input = updatePermissionsSchema.parse(request.body);
      response.json({ role: await service.updatePermissions(sessionId(response), roleSchema.parse(request.params.role), input.permissions) });
    },
  };
}
