import type { Role } from '@/types/staff';
export async function api<T = unknown>(
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
  role?: Role,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (role) headers['X-Staff-Role'] = role;
  if (method !== 'GET') {
    const { csrf } = await api<{ csrf: string }>('/staff/auth/csrf');
    headers['X-CSRF-Token'] = csrf;
    headers['Content-Type'] = 'application/json';
  }
  let response: Response;
  try {
    response = await fetch('/api/v1' + path, {
      method,
      body: body ? JSON.stringify(body) : undefined,
      headers,
      cache: 'no-store',
      credentials: 'same-origin',
    });
  } catch {
    throw new Error('Cannot reach the restaurant server. Check the connection.');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && path !== '/staff/auth/login') location.replace('/staff/login');
    if (response.status === 403 && payload?.error?.code === 'CHANGE_REQUIRED')
      location.replace('/staff/account');
    throw new Error(payload?.error?.message || 'The service is unavailable. Try again.');
  }
  return payload.data;
}
