import { AreaStack } from '@/components/stack';
import { accents } from '@/theme';

export const unstable_settings = { initialRouteName: 'index' };

export default function MeLayout() {
  return <AreaStack accent={accents.me} root="index" />;
}
