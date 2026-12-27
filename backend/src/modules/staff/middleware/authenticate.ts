import type { RequestHandler } from 'express';
import { StaffError } from '../staff.types.ts';
import type { StaffIdentity } from '../staff.types.ts';
import type { StaffService } from '../services/staff.service.ts';
import { tokenSchema } from '../validation/staff.validation.ts';

export function authenticate(service: StaffService): RequestHandler {
  return async (request, response, next) => {
    const match = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(request.headers.authorization ?? '');
    const parsed = tokenSchema.safeParse(match?.[1]);
    if (!parsed.success) throw new StaffError(401, 'A valid Bearer token is required.');
    response.locals.identity = await service.authenticate(parsed.data);
    next();
  };
}

export const requireAdmin: RequestHandler = (_request, response, next) => {
  const actor = response.locals.identity as StaffIdentity;
  if (!actor.staff.roles.includes('ADMIN')) throw new StaffError(403, 'Admin access is required.');
  next();
};
