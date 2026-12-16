import {
  DataTypes,
  Model,
  type InferAttributes,
  type InferCreationAttributes,
  type CreationOptional,
} from 'sequelize';
import { z } from 'zod';
import { audit, database, query, type Tx } from '../../lib/database.js';
import { AppError } from '../../lib/app-error.js';

export const id = z.number().int().min(1).max(2147483647);
export const menuInput = z.strictObject({
  name: z.string().trim().min(1).max(90),
  category: z.string().trim().min(1).max(40),
  price: z.number().int().min(1).max(10000000),
  available: z.boolean(),
});
export const ticket = z.strictObject({
  operationId: z.uuid(),
  table: z.number().int().min(1).max(999),
  request: z.string().trim().max(400).default(''),
  items: z
    .array(
      z.strictObject({
        dishId: id,
        revision: id,
        quantity: z.number().int().min(1).max(50),
        note: z.string().trim().max(180).default(''),
      }),
    )
    .min(1)
    .max(40),
});
export const decision = z.discriminatedUnion('decision', [
  z.strictObject({ decision: z.literal('ACCEPTED') }),
  z.strictObject({ decision: z.literal('REJECTED'), reason: z.string().trim().min(1).max(200) }),
]);
export const counter = z.enum(['CASH', 'CARD', 'UPI']);
export const step = z.enum(['PREPARING', 'READY', 'SERVED']);
function conflict(message: string): never {
  throw new AppError(409, 'CONFLICT', message);
}
function missing(): never {
  throw new AppError(404, 'NOT_FOUND', 'This record could not be found.');
}

class Dish extends Model<InferAttributes<Dish>, InferCreationAttributes<Dish>> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare category: string;
  declare price: number;
  declare available: boolean;
  declare revision: CreationOptional<number>;
}
function menu() {
  if (Dish.sequelize !== database())
    Dish.init(
      {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        name: DataTypes.TEXT,
        category: DataTypes.TEXT,
        price: DataTypes.INTEGER,
        available: DataTypes.BOOLEAN,
        revision: { type: DataTypes.INTEGER, defaultValue: 1 },
      },
      { sequelize: database(), tableName: 'dishes', timestamps: false },
    );
  return Dish;
}
export async function saveDish(
  actor: number,
  input: z.infer<typeof menuInput>,
  existing?: { id: number; revision: number },
) {
  return database().transaction(async (tx) => {
    const model = menu();
    const dish = existing
      ? await model.findByPk(existing.id, { transaction: tx, lock: true })
      : model.build(input);
    if (!dish) missing();
    if (existing && dish.revision !== existing.revision)
      conflict('The menu changed. Reopen this dish before saving.');
    if (existing) dish.set({ ...input, revision: dish.revision + 1 });
    await dish.save({ transaction: tx });
    await audit(tx, actor, existing ? 'EDIT_DISH' : 'ADD_DISH', dish.id);
    return dish;
  });
}
async function tableLock(tx: Tx, table: number) {
  await query('SELECT pg_advisory_xact_lock(7100,$1)', [table], tx);
}
export async function submit(actor: number, input: z.infer<typeof ticket>) {
  return database().transaction(async (tx) => {
    await tableLock(tx, input.table);
    const [sent] = await query<{ id: number; created_by: number }>(
      'SELECT id,created_by FROM orders WHERE operation_id=$1',
      [input.operationId],
      tx,
    );
    if (sent) {
      if (sent.created_by !== actor) conflict('This order reference has already been used.');
      return { id: sent.id };
    }
    let [visit] = await query<{ id: number; state: string }>(
      "SELECT id,state FROM visits WHERE table_no=$1 AND state IN ('OPEN','BILLED') FOR UPDATE",
      [input.table],
      tx,
    );
    if (visit?.state === 'BILLED') conflict('Settle the current bill before opening a new visit.');
    if (!visit)
      [visit] = await query<{ id: number; state: string }>(
        'INSERT INTO visits(table_no) VALUES($1) RETURNING id,state',
        [input.table],
        tx,
      );
    const dishes = await menu().findAll({
      where: { id: input.items.map((i) => i.dishId) },
      order: [['id', 'ASC']],
      transaction: tx,
      lock: tx.LOCK.SHARE,
    });
    const [order] = await query<{ id: number }>(
      'INSERT INTO orders(visit_id,request,created_by,operation_id) VALUES ($1,$2,$3,$4) RETURNING id',
      [visit!.id, input.request, actor, input.operationId],
      tx,
    );
    for (const item of input.items) {
      const dish = dishes.find((d) => d.id === item.dishId);
      if (!dish?.available || dish.revision !== item.revision)
        conflict('A dish changed or is unavailable. Remove it and review the menu.');
      await query(
        'INSERT INTO order_items(order_id,dish_id,name,price,quantity,note) VALUES ($1,$2,$3,$4,$5,$6)',
        [order!.id, dish.id, dish.name, dish.price, item.quantity, item.note],
        tx,
      );
    }
    await audit(tx, actor, 'SUBMIT', order!.id);
    return order!;
  });
}
export async function decide(actor: number, orderId: number, input: z.infer<typeof decision>) {
  return database().transaction(async (tx) => {
    const [order] = await query<{ decision: string; visit_id: number }>(
      `SELECT o.decision,o.visit_id FROM orders o JOIN visits v ON o.visit_id=v.id WHERE o.id=$1 FOR UPDATE OF v,o`,
      [orderId],
      tx,
    );
    if (!order) missing();
    if (order.decision !== 'PENDING') conflict('This order was already reviewed.');
    const accept = input.decision === 'ACCEPTED';
    if (accept) {
      const items = await query<{ available: boolean }>(
        `SELECT d.available FROM order_items i JOIN dishes d ON d.id=i.dish_id WHERE i.order_id=$1 ORDER BY d.id FOR SHARE OF d`,
        [orderId],
        tx,
      );
      if (!items.length || items.some((i) => !i.available))
        conflict('A dish is unavailable. Review the order with the guest.');
    }
    await query(
      'UPDATE orders SET decision=$1,rejection=$2,decided_at=now(),decided_by=$3 WHERE id=$4',
      [input.decision, accept ? null : input.reason, actor, orderId],
      tx,
    );
    await query(
      'UPDATE order_items SET status=$1,changed_at=now() WHERE order_id=$2',
      [accept ? 'QUEUED' : 'CANCELLED', orderId],
      tx,
    );
    if (!accept)
      await query(
        `UPDATE visits SET state='CANCELLED' WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM orders WHERE visit_id=$1 AND decision<>'REJECTED')`,
        [order.visit_id],
        tx,
      );
    await audit(tx, actor, input.decision, orderId);
  });
}
export async function advance(actor: number, itemId: number, status: z.infer<typeof step>) {
  const previous = { PREPARING: 'QUEUED', READY: 'PREPARING', SERVED: 'READY' }[status];
  await database().transaction(async (tx) => {
    const [item] = await query(
      `UPDATE order_items i SET status=$1,changed_at=now()
 FROM orders o WHERE i.order_id=o.id AND o.decision='ACCEPTED' AND i.id=$2 AND i.status=$3 RETURNING i.id`,
      [status, itemId, previous],
      tx,
    );
    if (!item) conflict('This item is not ready for that step. Refresh the order.');
    await audit(tx, actor, status, itemId);
  });
}
export async function bill(
  actor: number,
  visitId: number,
  method?: z.infer<typeof counter>,
  expectedAmount?: number,
) {
  return database().transaction(async (tx) => {
    const [v] = await query<{ state: string }>(
      'SELECT state FROM visits WHERE id=$1 FOR UPDATE',
      [visitId],
      tx,
    );
    if (!v) missing();
    if (method) {
      if (v.state !== 'BILLED') conflict('A finalized, unpaid bill is required.');
      const [paid] = await query(
        'UPDATE bills SET paid_at=now(),paid_by=$1,method=$2 WHERE visit_id=$3 AND paid_at IS NULL RETURNING id',
        [actor, method, visitId],
        tx,
      );
      if (!paid) conflict('This bill is already settled.');
    } else {
      if (v.state !== 'OPEN') conflict('This table is already closed for orders.');
      const [sum] = await query<{ amount: number; complete: boolean }>(
        `SELECT sum(i.price::bigint*i.quantity)::float8 AS amount,bool_and(i.status='SERVED') AS complete
 FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.visit_id=$1 AND o.decision<>'REJECTED'`,
        [visitId],
        tx,
      );
      if (!sum?.complete || !sum.amount)
        conflict('Resolve pending orders and serve all accepted items first.');
      if (sum.amount !== expectedAmount)
        conflict('The total has changed. Reopen the bill and review it.');
      await query(
        'INSERT INTO bills(visit_id,amount,issued_by) VALUES ($1,$2,$3)',
        [visitId, sum.amount, actor],
        tx,
      );
    }
    await query('UPDATE visits SET state=$1 WHERE id=$2', [method ? 'PAID' : 'BILLED', visitId], tx);
    await audit(tx, actor, method ? 'PAID_' + method : 'BILL', visitId);
  });
}
export async function board(kitchen: boolean) {
  // Single statement keeps all orders for the same visit consistent during checkout.
  const orders =
    await query(`SELECT o.id,v.table_no AS "table",o.request,o.decision,o.rejection,o.submitted_at AS "createdAt",o.decided_at AS "decidedAt",
 ${kitchen ? '' : `v.id AS "visitId",v.state,b.id AS "billId",b.amount::float8 AS amount,b.method,b.issued_at AS "issuedAt",b.paid_at AS "paidAt",`}
 (SELECT json_agg(json_build_object('id',i.id,'name',i.name,'quantity',i.quantity,'status',i.status,'note',i.note,'changedAt',i.changed_at
 ${kitchen ? '' : ", 'price',i.price,'available',d.available"}) ORDER BY i.id)
 FROM order_items i JOIN dishes d ON d.id=i.dish_id WHERE i.order_id=o.id) AS items
 FROM orders o JOIN visits v ON v.id=o.visit_id ${kitchen ? '' : 'LEFT JOIN bills b ON b.visit_id=v.id'}
 ORDER BY o.id DESC`);
  return kitchen
    ? { orders }
    : {
        orders,
        dishes: await menu().findAll({
          order: [
            ['category', 'ASC'],
            ['name', 'ASC'],
          ],
        }),
      };
}
