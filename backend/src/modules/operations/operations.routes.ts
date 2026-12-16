import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Staff } from '../staff/staff.service.js';
import { accessFor, type Access, type Feature } from '../features/features.service.js';
import * as service from './operations.service.js';

export const operations = Router();
const handle =
  (
    feature: Feature,
    action: (actor: number, access: Access, id: number, body: unknown) => Promise<unknown>,
  ): RequestHandler =>
  async (req, res) => {
    const staff: Staff = res.locals.staff;
    const access = await accessFor(
      staff,
      req.get('x-staff-role'),
      feature === 'kitchen' ? ['KITCHEN'] : ['ADMIN', 'MANAGER'],
    );
    access.requireFeature(feature);
    const id = req.params.id ? service.id.parse(Number(req.params.id)) : 0;
    const data = await action(staff.id, access, id, req.body);
    res.json({ success: true, data: data ?? { updated: true }, requestId: res.locals.requestId });
  };
operations.get(
  '/board',
  handle('orders', (_, access) => service.board(access)),
);
operations.get(
  '/kitchen',
  handle('kitchen', (_, access) => service.board(access)),
);
operations.get(
  '/menu',
  handle('menu', (_, access) => service.dishList(access)),
);
operations.get(
  '/billing',
  handle('billing', (_, access) => service.board(access, true)),
);
operations.post(
  '/dishes',
  handle('addDish', (actor, access, _, body) => {
    const input = service.menuInput.parse(body);
    if (!input.available) access.requireFeature('availability');
    return service.saveDish(actor, input);
  }),
);
operations.patch(
  '/dishes/:id',
  handle('menu', (actor, access, id, body) => {
    const { revision, ...changes } = service.menuInput
      .partial()
      .extend({ revision: service.id })
      .parse(body);
    return service.editDish(actor, id, revision, changes, access);
  }),
);
operations.post(
  '/orders',
  handle('newOrder', (actor, access, _, body) => {
    const input = service.ticket.parse(body);
    if (input.request || input.items.some((item) => item.note)) access.requireFeature('requests');
    return service.submit(actor, input);
  }),
);
operations.post(
  '/orders/:id/decision',
  handle('orders', (actor, access, id, body) => {
    const decision = service.decision.parse(body);
    access.requireFeature(decision.decision === 'ACCEPTED' ? 'accept' : 'reject');
    return service.decide(actor, id, decision);
  }),
);
operations.post(
  '/items/:id/prepare',
  handle('kitchen', (actor, access, id, body) => {
    const { status } = z.strictObject({ status: z.enum(['PREPARING', 'READY']) }).parse(body);
    access.requireFeature(status === 'PREPARING' ? 'prepare' : 'ready');
    return service.advance(actor, id, status);
  }),
);
operations.post(
  '/items/:id/serve',
  handle('serve', (actor, _, id) => service.advance(actor, id, 'SERVED')),
);
operations.post(
  '/visits/:id/bill',
  handle('finalize', (actor, _, id, body) =>
    service.bill(
      actor,
      id,
      undefined,
      z.strictObject({ expectedAmount: z.number().int().positive() }).parse(body).expectedAmount,
    ),
  ),
);
operations.post(
  '/visits/:id/payment',
  handle('payment', (actor, _, id, body) =>
    service.bill(actor, id, z.strictObject({ method: service.counter }).parse(body).method),
  ),
);
