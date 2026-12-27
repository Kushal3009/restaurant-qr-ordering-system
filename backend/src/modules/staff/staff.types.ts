import type { createDatabase } from '../../config/database.ts';

export type StaffDatabase = ReturnType<typeof createDatabase>;
export type StaffAccount = InstanceType<StaffDatabase['models']['StaffAccount']>;
export type StaffRoleCode = 'ADMIN' | 'MANAGER' | 'KITCHEN';

export interface StaffProfile {
  id: string;
  email: string;
  displayName: string;
  status: string;
  roles: string[];
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StaffIdentity {
  sessionId: string;
  staff: StaffProfile;
}

export class StaffError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
