import { AreaStack } from '@/components/stack';

export const unstable_settings = { initialRouteName: 'index' };

export default function MeLayout() {
  return <AreaStack area="me" root="index" />;
}
