import { redirect } from 'next/navigation';
import { currentUser } from '@/services/session';
import { Unavailable } from '@/components/Unavailable';

import { notFound } from 'next/navigation';
import type { Role } from '@/types/staff';
import { Workspace } from '@/components/Workspace';
import { sections } from '@/utils/navigation';
export default async function Page({
  params,
}: {
  params: Promise<{ role: string; section?: string[] }>;
}) {
  const route = await params;
  const role = route.role.toUpperCase() as Role;
  const section = sections.find((name) => name.toLowerCase() === route.section?.[0]);
  if (
    !['ADMIN', 'MANAGER', 'KITCHEN'].includes(role) ||
    (route.section && (!section || route.section.length > 1))
  )
    notFound();
  const user = await currentUser();
  if (user === 'offline') return <Unavailable />;
  if (!user) redirect('/staff/login');
  if (user.mustChange) redirect('/staff/account');
  if (!user.roles.includes(role))
    return (
      <main className="center">
        <h1>Access restricted</h1>
        <a href="/staff">Return to your workspace</a>
      </main>
    );
  return (
    <Workspace key={[user.id, role, section].join('-')} user={user} role={role} initial={section} />
  );
}
