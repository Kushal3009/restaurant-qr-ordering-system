import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
const displayName = z.string().trim().min(1).max(100);
const password = z.string().min(12).max(128);
export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const idSchema = z.uuid();
export const roleSchema = z.enum(['ADMIN', 'MANAGER', 'KITCHEN']);
const roles = z.array(roleSchema).min(1).max(3).refine((values) => new Set(values).size === values.length, 'Roles must be unique.');

export const bootstrapSchema = z.object({ email: emailSchema, displayName }).strict();
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) }).strict();
export const completeSetupSchema = z.object({ token: tokenSchema, password }).strict();
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password }).strict();
export const createStaffSchema = bootstrapSchema.extend({ roles });
export const updateStaffSchema = z.object({
  email: emailSchema.optional(),
  displayName: displayName.optional(),
  status: z.enum(['INVITED', 'ACTIVE', 'DISABLED']).optional(),
  roles: roles.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field.');
export const updateProfileSchema = z.object({ displayName }).strict();
export const updatePermissionsSchema = z.object({
  permissions: z.array(z.string().min(1).max(80)).max(30)
    .refine((values) => new Set(values).size === values.length, 'Permissions must be unique.'),
}).strict();
export const listStaffSchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['INVITED', 'ACTIVE', 'DISABLED']).optional(),
  search: z.string().trim().max(100).optional(),
}).strict();

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;
export type ListStaffInput = z.infer<typeof listStaffSchema>;
