import { z } from 'zod';

const positiveSeconds = z.coerce.number().int().min(60).max(2_592_000);

export const staffConfigSchema = z.object({
  sessionSeconds: positiveSeconds.default(28_800),
  setupSeconds: positiveSeconds.default(86_400),
  resetSeconds: positiveSeconds.default(3_600),
});

export type StaffConfig = z.infer<typeof staffConfigSchema>;

export function readStaffConfig(): StaffConfig {
  return staffConfigSchema.parse({
    sessionSeconds: process.env.STAFF_SESSION_SECONDS,
    setupSeconds: process.env.STAFF_SETUP_SECONDS,
    resetSeconds: process.env.STAFF_RESET_SECONDS,
  });
}
