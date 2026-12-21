export const logger = {
  info(message: string): void {
    console.info(`\x1b[34m[INFO] ${message}\x1b[0m`);
  },

  error(message: string): void {
    console.error(`\x1b[31m[ERROR] ${message}\x1b[0m`);
  },

  warn(message: string): void {
    console.warn(`\x1b[33m[WARN] ${message}\x1b[0m`);
  },
};
