import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createStaffController } from '../controllers/staff.controller.ts';
import { authenticate, requireAdmin } from '../middleware/authenticate.ts';
import type { StaffService } from '../services/staff.service.ts';

export function createStaffRouter(service: StaffService) {
  const router = Router();
  const controller = createStaffController(service);
  const signInLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Try again later.' },
  });

  router.post('/auth/login', signInLimit, controller.login);
  router.post('/auth/complete-setup', signInLimit, controller.completeSetup);
  router.use(authenticate(service));
  router.post('/auth/logout', controller.logout);
  router.get('/auth/me', controller.me);
  router.patch('/auth/me', controller.updateProfile);
  router.post('/auth/change-password', signInLimit, controller.changePassword);

  router.use('/admin', requireAdmin);
  router.get('/admin/staff', controller.listStaff);
  router.post('/admin/staff', controller.createStaff);
  router.get('/admin/staff/:id', controller.getStaff);
  router.patch('/admin/staff/:id', controller.updateStaff);
  router.post('/admin/staff/:id/reset-access', controller.resetAccess);
  router.get('/admin/roles', controller.listRoles);
  router.patch('/admin/roles/:role/permissions', controller.updatePermissions);

  return router;
}
