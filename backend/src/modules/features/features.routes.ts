import { Router, type RequestHandler } from 'express';
import { allowed } from '../staff/staff.service.js';
import { accessFor, changeFeature, settings, updateSetting, type Feature } from './features.service.js';

export const featureRoutes = Router();
// Keep recovery available even if an admin disables their own staff directory.
featureRoutes.use((req, res, next) => {
  allowed(res.locals.staff, 'ADMIN');
  next();
});
featureRoutes.get('/', async (_req, res) =>
  res.json({ success: true, data: await settings(), requestId: res.locals.requestId }),
);
featureRoutes.patch('/', async (req, res) => {
  const data = await updateSetting(res.locals.staff.id, changeFeature.parse(req.body));
  res.json({ success: true, data, requestId: res.locals.requestId });
});
export const adminFeature =
  (key: Feature): RequestHandler =>
  async (req, res, next) => {
    const access = await accessFor(res.locals.staff, req.get('x-staff-role'), ['ADMIN']);
    access.requireFeature(key);
    next();
  };
