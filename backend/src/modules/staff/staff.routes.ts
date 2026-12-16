import { adminFeature, featureRoutes } from '../features/features.routes.js';
import { accessFor } from '../features/features.service.js';
import { Router, type Request, type Response, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/app-error.js';
import * as auth from './staff.service.js';
import { operations } from '../operations/operations.routes.js';

export const staffRouter = Router();
const cookie = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
};
const sid = 'restaurant_session';
const nonce = 'restaurant_prelogin';
const token = (req: Request): string => (typeof req.cookies[sid] === 'string' ? req.cookies[sid] : '');
const csrf = (value: string) => auth.digest('restaurant-csrf:' + value);
const send = (res: Response, data: unknown) =>
  res.json({ success: true, requestId: res.locals.requestId, data });
const guard =
  (...roles: auth.Role[]): RequestHandler =>
  (_req, res, next) => {
    auth.allowed(res.locals.staff, ...roles);
    next();
  };
const attempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: { code: 'LOGIN_LIMIT', message: 'Too many attempts. Try again in 15 minutes.' },
      requestId: res.locals.requestId,
    });
  },
});
staffRouter.use(cookieParser());
staffRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
staffRouter.get('/public/restaurant', async (_req, res) => send(res, await auth.restaurant()));
staffRouter.get('/staff/auth/csrf', (req, res) => {
  let key = token(req) || req.cookies[nonce];
  if (!key) {
    key = auth.randomToken();
    res.cookie(nonce, key, { ...cookie, maxAge: 900000 });
  }
  send(res, { csrf: csrf(key) });
});
staffRouter.use((req, _res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const key = token(req) || req.cookies[nonce];
    if (req.get('Origin') !== env.APP_ORIGIN || !key || req.get('x-csrf-token') !== csrf(key))
      throw new AppError(403, 'CSRF', 'Refresh the page and try again.');
  }
  next();
});
staffRouter.post('/staff/auth/login', attempts, async (req, res) => {
  const { user, token: session } = await auth.signIn(auth.credentials.parse(req.body));
  if (token(req)) await auth.logout(token(req));
  res
    .clearCookie(nonce, cookie)
    .cookie(sid, session, { ...cookie, maxAge: env.SESSION_HOURS * 3600000 });
  send(res, user);
});
staffRouter.post('/staff/auth/logout', async (req, res) => {
  await auth.logout(token(req));
  res.clearCookie(sid, cookie);
  send(res, { loggedOut: true });
});
staffRouter.use(['/staff', '/admin'], async (req, res, next) => {
  res.locals.staff = await auth.identify(token(req), req.method !== 'GET' || req.path === '/auth/me');
  next();
});
staffRouter.get('/staff/auth/me', (_req, res) => send(res, res.locals.staff));
staffRouter.post('/staff/auth/change-password', attempts, async (req, res) => {
  await auth.changePassword(res.locals.staff, auth.change.parse(req.body));
  res.clearCookie(sid, cookie);
  send(res, { changed: true });
});
staffRouter.use('/admin/features', featureRoutes);
staffRouter.get('/staff/workspaces/:role', async (req, res) => {
  const workspace = auth.role.parse(req.params.role.toUpperCase());
  const access = await accessFor(res.locals.staff, workspace, [workspace]);
  send(res, { user: res.locals.staff, workspace, features: access.features });
});
staffRouter.get('/admin/restaurant', guard('ADMIN'), async (_req, res) =>
  send(res, await auth.restaurant()),
);
staffRouter.get('/admin/staff', adminFeature('staff'), async (_req, res) =>
  send(res, await auth.listStaff()),
);
staffRouter.post('/admin/staff', adminFeature('provision'), async (req, res) => {
  const temporaryPassword = auth.temporaryPassword();
  const id = await auth.createUser(
    auth.provision.parse(req.body),
    temporaryPassword,
    res.locals.staff.id,
  );
  send(res, { id, temporaryPassword });
});
staffRouter.patch('/admin/staff/:id', adminFeature('activate'), async (req, res) => {
  await auth.setActive(
    res.locals.staff,
    z.coerce.number().int().positive().parse(req.params.id),
    z.strictObject({ active: z.boolean() }).parse(req.body).active,
  );
  send(res, { updated: true });
});
staffRouter.use('/staff/operations', operations);
