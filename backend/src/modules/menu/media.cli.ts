import { createApp } from '../../app.ts';
import { createDatabase } from '../../config/database.ts';

const database = createDatabase();
try {
  const app = createApp(database);
  await app.locals.cleanupMenuImages();
  console.info('Menu photo cleanup is complete.');
} catch {
  console.error('Photo cleanup failed. Check database access and MENU_UPLOAD_DIR permissions.');
  process.exitCode = 1;
} finally {
  await database.sequelize.close();
}
