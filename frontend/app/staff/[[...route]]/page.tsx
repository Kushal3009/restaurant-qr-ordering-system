import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { StaffApp, SignIn, Unavailable } from '../../screens';
import type { User } from '../../data';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ route?: string[] }>;
  searchParams: Promise<{ changed?: string }>;
}) {
  const changed = (await searchParams).changed === '1';
  const route = (await params).route?.join('/') ?? '';
  if (!['', 'login', 'account', 'admin', 'manager', 'kitchen'].includes(route)) notFound();
  const session = (await cookies()).get('restaurant_session');
  if (!session) {
    if (route === 'login') return <SignIn changed={changed} />;
    redirect('/staff/login');
  }
  const api = process.env.API_URL || 'http://127.0.0.1:4105';
  const response = await fetch(api + '/api/v1/staff/auth/me', {
    headers: { cookie: 'restaurant_session=' + encodeURIComponent(session.value) },
    cache: 'no-store',
  }).catch(() => null);
  if (!response || response.status >= 500) return <Unavailable />;
  if (!response.ok) {
    if (route === 'login') return <SignIn changed={changed} />;
    redirect('/staff/login');
  }
  const user: User = (await response.json()).data;
  if (user.mustChange && route !== 'account') redirect('/staff/account');
  if (!route || route === 'login') redirect('/staff/' + user.roles[0].toLowerCase());
  if (route !== 'account' && !user.roles.includes(route.toUpperCase()))
    return (
      <main className="center">
        <h1>Access restricted</h1>
        <a href="/staff">Return to your workspace</a>
      </main>
    );
  return <StaffApp key={user.id + '-' + route} user={user} role={route.toUpperCase()} />;
}
