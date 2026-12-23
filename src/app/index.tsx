import { Redirect } from 'expo-router';
import { useSession } from '@/features/account/session';

export default function Index() {
  const { session } = useSession();
  return <Redirect href={session ? '/home' : '/sign-in'} />;
}
