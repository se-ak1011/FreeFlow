import { AreaStack } from '@/components/stack';
import { AccentProvider } from '@/components/ui';
import { Connect } from '@/features/account/connect';
import { useCouple } from '@/features/account/session';
import { accents } from '@/theme';

export const unstable_settings = { initialRouteName: 'index' };

export default function UsLayout() {
  const { relationship } = useCouple();
  return relationship ? <AreaStack accent={accents.us} root="index" /> : <AccentProvider value={accents.us}><Connect /></AccentProvider>;
}
