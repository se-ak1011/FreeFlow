import { SharedStack } from '@/components/stack';

export const unstable_settings = { initialRouteName: 'index' };

export default function HomeLayout() {
  return <SharedStack area="home" />;
}
