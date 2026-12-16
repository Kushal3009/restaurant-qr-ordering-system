import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { allowed, type Staff } from '../staff/staff.service.js';
import * as service from './operations.service.js';

export const operations = Router();
const handle =
  (
    action: (staff: Staff, id: number, body: unknown) => Promise<unknown>,
    kitchen = false,
  ): RequestHandler =>
  async (req, res) => {
    const staff: Staff = res.locals.staff;
    allowed(staff, ...(kitchen ? ['KITCHEN' as const] : ['ADMIN' as const, 'MANAGER' as const]));
    const id = req.params.id ? service.id.parse(Number(req.params.id)) : 0;
    const data = await action(staff, id, req.body);
    res.json({ success: true, data: data ?? { updated: true }, requestId: res.locals.requestId });
  };
operations.get(
  '/board',
  handle(() => service.board(false)),
);
operations.get(
  '/kitchen',
  handle(() => service.board(true), true),
);
operations.post(
  '/dishes',
  handle((u, _, input) => service.saveDish(u.id, service.menuInput.parse(input))),
);
operations.patch(
  '/dishes/:id',
  handle((u, id, input) => {
    const { revision, ...dish } = service.menuInput.extend({ revision: service.id }).parse(input);
    return service.saveDish(u.id, dish, { id, revision });
  }),
);
operations.post(
  '/orders',
  handle((u, _, input) => service.submit(u.id, service.ticket.parse(input))),
);
operations.post(
  '/orders/:id/decision',
  handle((u, id, input) => service.decide(u.id, id, service.decision.parse(input))),
);
operations.post(
  '/items/:id/prepare',
  handle(
    (u, id, input) =>
      service.advance(
        u.id,
        id,
        z.strictObject({ status: z.enum(['PREPARING', 'READY']) }).parse(input).status,
      ),
    true,
  ),
);
operations.post(
  '/items/:id/serve',
  handle((u, id) => service.advance(u.id, id, 'SERVED')),
);
operations.post(
  '/visits/:id/bill',
  handle((u, id, input) =>
    service.bill(
      u.id,
      id,
      undefined,
      z.strictObject({ expectedAmount: z.number().int().positive() }).parse(input).expectedAmount,
    ),
  ),
);
operations.post(
  '/visits/:id/payment',
  handle((u, id, input) =>
    service.bill(u.id, id, z.strictObject({ method: service.counter }).parse(input).method),
  ),
);
