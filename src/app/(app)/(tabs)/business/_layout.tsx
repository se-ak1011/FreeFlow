import { AreaStack } from '@/components/stack';

export const unstable_settings = { initialRouteName: 'index' };

export default function BusinessLayout() {
  return <AreaStack area="business" root="index" />;
}
