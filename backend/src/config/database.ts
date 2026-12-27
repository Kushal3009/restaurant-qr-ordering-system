import { Sequelize } from 'sequelize';
import { initializeModels } from '../modules/staff/models/index.ts';

export function createDatabase(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl || !/^postgres(?:ql)?:\/\//i.test(databaseUrl)) {
    throw new Error('Set DATABASE_URL to the PostgreSQL connection URL.');
  }

  const sequelize = new Sequelize(databaseUrl, { dialect: 'postgres', logging: false });
  const models = initializeModels(sequelize);

  return { sequelize, models };
}
