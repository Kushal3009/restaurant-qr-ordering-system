import { createDatabase } from '../../config/database.ts';
import { migrateStaffDatabase } from './database/migrate.ts';
import { readStaffConfig } from './staff.config.ts';
import { StaffError } from './staff.types.ts';
import { createStaffService } from './services/staff.service.ts';
import { bootstrapSchema } from './validation/staff.validation.ts';
import { ZodError } from 'zod';
import { migrateMenuDatabase } from '../menu/database/migrate.ts';

let database: ReturnType<typeof createDatabase> | undefined;
try {
  database = createDatabase();
  const [command, email, displayName] = process.argv.slice(2);
  if (command === 'migrate') {
    await migrateStaffDatabase(database);
    await migrateMenuDatabase(database);
    console.info('Staff and menu database migrations are complete.');
  } else if (command === 'bootstrap' || command === 'reissue-bootstrap') {
    const service = createStaffService(database, readStaffConfig());
    const result = command === 'bootstrap'
      ? await service.bootstrap(bootstrapSchema.parse({ email, displayName }))
      : await service.reissueBootstrap();
    // The operator receives this one-time credential for account setup.
    console.info(JSON.stringify(result, null, 2));
  } else {
    throw new StaffError(400, 'Use migrate, bootstrap <email> "<display name>", or reissue-bootstrap.');
  }
} catch (error) {
  if (error instanceof StaffError) console.error(error.message);
  else if (error instanceof ZodError) console.error('Provide a valid email and display name.');
  else console.error('Staff command failed. Check DATABASE_URL and run the database migration first.');
  process.exitCode = 1;
} finally {
  await database?.sequelize.close();
}
