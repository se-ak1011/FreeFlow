import { AreaStack } from '@/components/stack';
import { AccentProvider } from '@/components/ui';
import { Connect } from '@/features/account/connect';
import { useCouple } from '@/features/account/session';
import { accents } from '@/theme';

export const unstable_settings = { initialRouteName: 'index' };

export default function HomeLayout() {
  const { relationship } = useCouple();
  return relationship ? <AreaStack accent={accents.home} root="index" /> : <AccentProvider value={accents.home}><Connect /></AccentProvider>;
}
