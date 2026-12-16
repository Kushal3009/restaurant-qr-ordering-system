import { redirect } from 'next/navigation';
import { currentUser } from '@/services/session';
import { Unavailable } from '@/components/Unavailable';

import { SignIn } from '@/features/auth/SignIn';
export default async function Page() {
  const user = await currentUser();
  if (user === 'offline') return <Unavailable />;
  if (!user) redirect('/staff/login');
  return <SignIn user={user} />;
}
