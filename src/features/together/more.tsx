import { use, type ReactNode } from 'react';
import { View } from 'react-native';
import { Button, useLook } from '@/components/ui';
import { NewsCard } from '@/features/news/news-card';
import { BirthdaySoon } from '@/features/profile/birthday';
import { Over } from '@/features/spaces/panel';
import { SpacesComb, useOpenSpace } from '@/features/spaces/start';
import { Ways } from '@/features/spaces/part';
import { useOpenToday } from '@/features/spaces/today';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';

/** Everything that isn't needed every day, one tap away. */
export function MorePanel({ children }: { children: (open: () => void) => ReactNode }) {
  const over = use(Over);
  const { accents } = useLook();
  return children(() => { tick(); over({ id: 'more', title: 'Everything else', icon: 'grid', accent: accents.home, node: <More /> }); });
}

function More() {
  const open = useOpenSpace();
  const openToday = useOpenToday();
  return (
    <View style={{ gap: space.l, paddingTop: space.s }}>
      <BirthdaySoon />
      <NewsCard />
      <SpacesComb />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        <Button small kind="soft" icon="list" label="Today’s schedule" onPress={openToday} />
        <Button small kind="soft" icon="edit-3" label="Quick notes" onPress={() => { tick(); open('notes'); }} />
        <Button small kind="soft" icon="moon" label="Sleep and alarms" onPress={() => { tick(); open('sleep'); }} />
      </View>
      <Ways ways={[{ icon: 'repeat', label: 'Daily routine', href: '/routine' }, { icon: 'lock', label: 'Locked notes', href: '/locked' }, { icon: 'credit-card', label: 'Wallet', href: '/wallet' }, { icon: 'sliders', label: 'Make it yours', href: '/look' }]} />
    </View>
  );
}
