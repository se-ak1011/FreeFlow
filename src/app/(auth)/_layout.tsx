import { AreaStack } from '@/components/stack';
import { accents } from '@/theme';

export const unstable_settings = { initialRouteName: 'sign-in' };

export default function AuthLayout() {
  return <AreaStack accent={accents.home} root="sign-in" />;
}
