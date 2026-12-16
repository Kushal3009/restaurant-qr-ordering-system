import { cookies } from 'next/headers';
import type { User } from '@/types/staff';

// Server-only session lookup for Next.js route entry points.
export async function currentUser(): Promise<User | null | 'offline'> {
  const session = (await cookies()).get('restaurant_session');
  if (!session) return null;
  const api = process.env.API_URL || 'http://127.0.0.1:4105';
  const response = await fetch(api + '/api/v1/staff/auth/me', {
    headers: { cookie: 'restaurant_session=' + encodeURIComponent(session.value) },
    cache: 'no-store',
  }).catch(() => null);
  if (!response || response.status >= 500) return 'offline';
  if (!response.ok) return null;
  return (await response.json()).data;
}
