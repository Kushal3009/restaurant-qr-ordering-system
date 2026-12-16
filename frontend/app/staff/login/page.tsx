import { redirect } from 'next/navigation';
import { currentUser } from '@/services/session';
import { Unavailable } from '@/components/Unavailable';

import { SignIn } from '@/features/auth/SignIn';
export default async function Page({ searchParams }: { searchParams: Promise<{ changed?: string }> }) {
  const user = await currentUser();
  if (user === 'offline') return <Unavailable />;
  if (user) redirect('/staff');
  return <SignIn changed={(await searchParams).changed === '1'} />;
}
