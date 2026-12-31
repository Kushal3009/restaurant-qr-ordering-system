// Real API and disposable PostgreSQL. Never reads the development database URL.
import { execFile, execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { createApp } from "../../backend/src/app.ts";
import { createDatabase } from "../../backend/src/config/database.ts";
import { migrateStaffDatabase } from "../../backend/src/modules/staff/database/migrate.ts";
import { migrateMenuDatabase } from "../../backend/src/modules/menu/database/migrate.ts";
import { createStaffService } from "../../backend/src/modules/staff/services/staff.service.ts";

const execute = promisify(execFile);
const directory = await mkdtemp(join(tmpdir(), "restaurant-ui-"));
const bin = execFileSync("pg_config", ["--bindir"], {
  encoding: "utf8",
}).trim();
const dataDirectory = join(directory, "data");
let started = false;
let database: ReturnType<typeof createDatabase> | undefined;
let server: ReturnType<ReturnType<typeof createApp>["listen"]> | undefined;
let cleanup: Promise<void> | undefined;
function stop(): Promise<void> {
  return (cleanup ??= cleanupDatabase());
}
async function cleanupDatabase() {
  server?.closeAllConnections();
  if (server)
    await new Promise<void>((resolve) => server!.close(() => resolve()));
  await database?.sequelize.close();
  if (started)
    await execute(join(bin, "pg_ctl"), [
      "-D",
      dataDirectory,
      "-m",
      "immediate",
      "-w",
      "stop",
    ]);
  await rm(directory, { recursive: true, force: true });
}
process.once("SIGTERM", () => {
  void stop().then(() => process.exit());
});
process.once("SIGINT", () => {
  void stop().then(() => process.exit());
});
try {
  await execute(join(bin, "initdb"), [
    "-D",
    dataDirectory,
    "-U",
    "ui_test",
    "--no-locale",
    "-A",
    "trust",
  ]);
  await execute(join(bin, "pg_ctl"), [
    "-D",
    dataDirectory,
    "-l",
    join(directory, "postgres.log"),
    "-o",
    `-c listen_addresses='' -k ${directory}`,
    "-w",
    "start",
  ]);
  started = true;
  database = createDatabase(
    `postgresql://ui_test@localhost/postgres?host=${directory}`,
  );
  await migrateStaffDatabase(database);
  await migrateMenuDatabase(database);
  const config = {
    sessionSeconds: 3600,
    setupSeconds: 3600,
    resetSeconds: 3600,
  };
  const service = createStaffService(database, config);
  const admin = await service.bootstrap({
    email: "admin@example.com",
    displayName: "Ananya Patel",
  });
  await service.completeSetup(admin.access.token, "Restaurant-test-123!");
  const login = await service.login(
    "admin@example.com",
    "Restaurant-test-123!",
  );
  const identity = await service.authenticate(login.token);
  for (let index = 1; index <= 12; index++) {
    const member = await service.createStaff(identity.sessionId, {
      email: `staff${index}@example.com`,
      displayName: `Team Member ${index}`,
      roles: [index % 2 ? "MANAGER" : "KITCHEN"],
    });
    if (index <= 7)
      await service.completeSetup(member.access.token, "Restaurant-test-123!");
  }
  server = createApp(database, config, {
    menuUploadDir: join(directory, "uploads"),
  }).listen(3310, "127.0.0.1");
} catch (error) {
  console.error(error);
  await stop();
  process.exitCode = 1;
}
