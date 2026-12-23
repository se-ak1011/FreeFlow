import { AreaStack } from '@/components/stack';

export const unstable_settings = { initialRouteName: 'sign-in' };

export default function AuthLayout() {
  return <AreaStack area="home" root="sign-in" />;
}
