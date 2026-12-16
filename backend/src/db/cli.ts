import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { env } from '../config/env.js';
import { migrate, closeDatabase, query, checkDatabaseConnection } from '../lib/database.js';
import {
  createUser,
  provision,
  temporaryPassword,
  updatePassword,
} from '../modules/staff/staff.service.js';
import { advance, decide, saveDish, submit } from '../modules/operations/operations.service.js';

async function seed() {
  if (env.NODE_ENV === 'production') throw new Error('Demo disabled');
  const [row] = await query<{ empty: boolean }>(
    'SELECT NOT EXISTS(SELECT FROM staff_users) AND NOT EXISTS(SELECT FROM dishes) AS empty',
  );
  if (!row?.empty) throw new Error('Demo requires a new empty restaurant');
  const credentials = [];
  const ids: number[] = [];
  for (const [name, role] of [
    ['Kushal', 'ADMIN'],
    ['Mira', 'MANAGER'],
    ['Dev', 'KITCHEN'],
  ] as const) {
    const email = role.toLowerCase() + '@restaurant.test';
    const secret = temporaryPassword();
    ids.push(await createUser(provision.parse({ name, email, roles: [role] }), secret));
    credentials.push(email + '    ' + secret);
  }
  const folder = join(homedir(), '.local', 'share', 'restaurant-qr');
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const file = join(folder, env.NODE_ENV === 'test' ? 'test-logins.txt' : 'demo-logins.txt');
  await writeFile(
    file,
    'Temporary staff logins. Change each password and remove this file.\n' +
      credentials.join('\n') +
      '\n',
    { mode: 0o600, flag: 'wx' },
  );
  console.log('Temporary logins saved privately in', file);
  const manager = ids[1]!,
    chef = ids[2]!;
  const dishes: { id: number }[] = [];
  for (const [name, category, price] of [
    ['Paneer tikka', 'Starters', 260],
    ['Dal makhani', 'Mains', 280],
    ['Garlic naan', 'Breads', 75],
    ['Masala chaas', 'Drinks', 85],
    ['Veg biryani', 'Mains', 320],
    ['Gulab jamun', 'Desserts', 110],
    ['Hara bhara kebab', 'Starters', 220],
    ['Mango lassi', 'Drinks', 130],
    ['Butter roti', 'Breads', 45],
    ['Palak paneer', 'Mains', 290],
  ] as const)
    dishes.push(await saveDish(manager, { name, category, price: price * 100, available: true }));
  for (const [table, request, lines, progress] of [
    [
      4,
      '',
      [
        [1, 1],
        [2, 2],
      ],
      3,
    ],
    [
      8,
      'Pack the chutney separately.',
      [
        [6, 1],
        [7, 2],
      ],
      2,
    ],
    [
      2,
      '',
      [
        [4, 2],
        [3, 2],
      ],
      1,
    ],
    [
      10,
      'No onion or garlic, please.',
      [
        [9, 1],
        [8, 3],
      ],
      0,
    ],
    [
      6,
      '',
      [
        [1, 1],
        [2, 3],
        [7, 1],
      ],
      -1,
    ],
    [
      3,
      'Less spicy, please.',
      [
        [4, 1],
        [3, 2],
      ],
      -1,
    ],
    [
      12,
      'Please bring the drinks first.',
      [
        [0, 2],
        [7, 2],
      ],
      -1,
    ],
  ] as const) {
    const order = await submit(manager, {
      table,
      operationId: randomUUID(),
      request,
      items: lines.map(([index, quantity]) => ({
        dishId: dishes[index]!.id,
        quantity,
        note: index === 0 ? 'Extra mint chutney' : '',
        revision: 1,
      })),
    });
    if (progress < 0) continue;
    await decide(manager, order.id, { decision: 'ACCEPTED' });
    for (const item of await query<{ id: number }>('SELECT id FROM order_items WHERE order_id=$1', [
      order.id,
    ])) {
      if (progress > 0) await advance(chef, item.id, 'PREPARING');
      if (progress > 1) await advance(chef, item.id, 'READY');
      if (progress > 2) await advance(manager, item.id, 'SERVED');
    }
  }
}
const [command, address, roles, name] = process.argv.slice(2);
try {
  if (command === 'db:migrate') {
    await migrate();
    await checkDatabaseConnection();
    console.log('Database ready.');
  } else if (command === 'demo:seed') await seed();
  else if (command === 'staff:create' || command === 'staff:reset') {
    const secret = temporaryPassword();
    if (!address) throw new Error('Supply an email');
    if (command === 'staff:create')
      await createUser(provision.parse({ email: address, name, roles: roles?.split(',') }), secret);
    else await updatePassword(address, secret);
    console.log('Temporary password (shown once):', secret);
  } else throw new Error('Unknown command');
} catch (error) {
  console.error(
    'Unable to complete ' + command + '.',
    error instanceof Error ? error.name : 'Error',
    error instanceof Error && error.name === 'Error'
      ? error.message
      : 'Verify input, migrations and database settings.',
  );
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
