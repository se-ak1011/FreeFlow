import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useWayIn } from '@/components/board';
import { useLook } from '@/components/look';
import { Press } from '@/components/motion';
import { usePin } from '@/components/pinned';
import { Button, Card, Icon, T, useAccent } from '@/components/ui';
import { fromDay, today } from '@/lib/dates';
import { space } from '@/theme';
import { useMoment } from './now';
import type { Slot } from './plan';
import { Horizon } from './track';
import { useDay } from './use-day';

export function useSlotColor() {
  const { accents, colors } = useLook();
  return (slot: Slot) => slot.color ?? (slot.kind === 'routine' ? accents.home.strong : slot.kind === 'want' ? accents.us.strong : colors.muted);
}

/** The day on a card, for Home with your own cards. */
export function DayCard() {
  const accent = useAccent();
  const { pad } = useLook();
  const all = useDay(today());
  const { open: whole, go: open, all: page } = useWayIn('/day');
  const moment = useMoment(all, open);
  const box = usePin(whole, { title: 'Today', icon: 'sun', color: accent.strong, glaze: accent.glaze, fold: open });
  const [width, setWidth] = useState(0);
  const empty = !all.loads.some((l) => l.isPending) && !all.routine.length;
  return (
    <View ref={box} collapsable={false}><Card style={{ gap: space.s }}>
      <Press accessibilityRole="button" accessibilityLabel={whole ? 'Fold up your day' : 'Unfold your day'} accessibilityState={{ expanded: whole }} aria-expanded={whole} onPress={open} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44 }}>
        <View style={{ flex: 1 }}>
          <T kind="heading" size={19} accessibilityRole="none">Today</T>
          <T kind="small" size={13.5} numberOfLines={1}>{fromDay(today()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</T>
        </View>
        {all.asked.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: accent.soft }}><Icon name="smile" size={14} color={accent.strong} /><T kind="small" size={13} color={accent.strong}>{`${all.asked.length} asked`}</T></View> : null}
        <Icon name={whole ? 'chevron-up' : 'chevron-down'} size={19} color={accent.strong} />
      </Press>
      {whole ? page : (
        <>
          <View style={{ marginHorizontal: 4 - pad, alignItems: 'center', minHeight: 180 }} onLayout={(e) => setWidth(Math.min(420, Math.floor(e.nativeEvent.layout.width)))}>
            {width ? <Horizon large of={moment} width={width} /> : null}
          </View>
          {all.allDay.length ? <T kind="small" size={13} numberOfLines={2}>{`All day: ${all.allDay.map((e) => e.title).join(', ')}`}</T> : null}
          {empty ? <Button small kind="soft" icon="repeat" label="Add your daily routine" onPress={() => router.push('/routine')} /> : null}
        </>
      )}
      {moment.sheets}
    </Card></View>
  );
}
