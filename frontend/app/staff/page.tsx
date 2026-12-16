import { redirect } from 'next/navigation';
import { currentUser } from '@/services/session';
import { Unavailable } from '@/components/Unavailable';

export default async function Page() {
  const user = await currentUser();
  if (user === 'offline') return <Unavailable />;
  if (!user) redirect('/staff/login');
  redirect(user.mustChange ? '/staff/account' : '/staff/' + user.roles[0].toLowerCase());
}
