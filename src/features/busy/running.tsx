import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, T, useLook } from '@/components/ui';
import { leftShort, minute, timeLeft, timerName, type Timer } from '@/features/clock/clock';
import { Disc, TimerRow, TimerSheet } from '@/features/clock/parts';
import { addTime, nameTimer, stopRing, useClock, useNow } from '@/features/clock/store';
import { tick } from '@/lib/haptics';
import type { Activity } from '@/lib/types';
import { clockOf } from './busy';
import { Mine } from './card';
import { useBusy } from './provider';

/** How tall the line on Home is. */
export const runningLine = 40;

/** Everything that goes on now: what someone is doing, and what runs by itself. What rings for something they do belongs to it. */
export function useRunning() {
  const { mine } = useBusy();
  const { timers } = useClock();
  const with_ = mine.map((activity) => ({ activity, timer: timers.find((t) => t.label === activity.title) }));
  const alone = timers.filter((t) => !with_.some((w) => w.timer === t)).sort((a, b) => (a.ends ?? Infinity) - (b.ends ?? Infinity));
  return { alone, with: with_, count: alone.length + mine.length };
}

/** What is in the oven, in the dryer and in someone's hands, next to each other, each with its own time. Nothing while nothing goes on. */
export function RunningLine() {
  const running = useRunning();
  const { accents, colors } = useLook();
  const accent = accents.home;
  const [sheet, setSheet] = useState<'all' | 'new' | null>(null);
  if (!running.count && !sheet) return null;
  return (
    <>
      <View testID="running" style={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: runningLine }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexShrink: 1, flexGrow: 0 }} contentContainerStyle={{ gap: 7, alignItems: 'center' }}>
          {running.alone.map((t) => <Pill key={t.id} name={timerName(t)} timer={t} onPress={() => setSheet('all')} />)}
          {running.with.map(({ activity, timer }) => <Pill key={activity.id} name={activity.title} timer={timer} since={activity} onPress={() => setSheet('all')} />)}
        </ScrollView>
        <Press accessibilityRole="button" accessibilityLabel="Start another timer" hitSlop={5} onPress={() => { tick(); setSheet('new'); }} style={[styles.pill, styles.more, { borderColor: colors.line }]}><Icon name="plus" size={17} color={accent.strong} /></Press>
      </View>
      {sheet === 'all' ? <RunningSheet onNew={() => setSheet('new')} onClose={() => setSheet(null)} /> : sheet === 'new' ? <TimerSheet onClose={() => setSheet(null)} /> : null}
    </>
  );
}

function Pill({ name, timer, since, onPress }: { name: string; timer?: Timer; since?: Activity; onPress: () => void }) {
  const { accents, colors } = useLook();
  const accent = accents.home;
  const { stop, working } = useBusy();
  // By the second only while seconds are shown.
  const rough = useNow(false);
  const close = Boolean(timer?.ends && timer.ends - rough < 1.2 * minute && timer.ends > rough - 1000);
  const fine = useNow(close);
  const now = close ? fine : rough;
  const ready = timer ? timeLeft(timer, now) === 0 : false;
  const says = timer ? leftShort(timer, now) : `since ${clockOf(since!.started_at)}`;
  const ink = ready ? accent.on : colors.ink;
  // What rang and isn't something they do is put away with one press.
  const away = ready && !since;
  return (
    <View style={[styles.pill, { borderColor: accent.rim, backgroundColor: ready ? accent.fill : colors.surface }]}>
      {since ? <Press accessibilityRole="button" accessibilityLabel={`End ${name}`} hitSlop={{ top: 8, bottom: 8, left: 12, right: 2 }} onPress={() => { if (!working) stop(since); }} style={[styles.end, { borderColor: ready ? ink : accent.strong }]}><View style={{ width: 7, height: 7, borderRadius: 1.5, backgroundColor: ready ? ink : accent.strong }} /></Press> : null}
      <Press accessibilityRole="button" accessibilityLabel={away ? `${name} is ready. Put it away` : `Running: ${name}, ${timer && !ready && timer.ends !== null ? `${says} left` : says}`} onPress={() => { tick(); if (away) void stopRing(timer!.id); else onPress(); }} style={styles.words}>
      {ready ? <Icon name="check" size={15} color={ink} /> : timer ? <Disc share={timeLeft(timer, now) / timer.length} size={17} color={accent.fill} faded={accent.soft} /> : null}
      <T strong size={14} color={ink} numberOfLines={1} allowFontScaling={false} style={{ maxWidth: 130 }}>{name}</T>
      <T size={13} color={ready ? ink : colors.muted} numberOfLines={1} allowFontScaling={false}>{says}</T>
      </Press>
    </View>
  );
}

const usual = ['Oven', 'Washing machine', 'Dryer', 'Dishwasher'];
/** All of it, each with what can be done about it. */
function RunningSheet({ onNew, onClose }: { onNew: () => void; onClose: () => void }) {
  const running = useRunning();
  return (
    <Sheet title="Right now" onClose={onClose}>
      {running.alone.map((t) => (
        <View key={t.id} style={{ gap: 8 }}>
          <TimerRow timer={t} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button small kind="soft" icon="plus" label="5 min" name={`5 more minutes for ${timerName(t)}`} onPress={() => { tick(); void addTime(t.id); }} />
            {t.label ? null : usual.map((name) => <Button key={name} small kind="plain" label={name} name={`This is the ${name.toLowerCase()}`} onPress={() => { tick(); void nameTimer(t.id, name); }} />)}
          </View>
        </View>
      ))}
      {running.with.map(({ activity, timer }) => <View key={activity.id} style={{ gap: 8 }}><Mine activity={activity} onClose={onClose} />{timer ? <TimerRow timer={timer} /> : null}</View>)}
      {running.count ? null : <T>Nothing is running.</T>}
      <Button kind="soft" icon="plus" label="Another timer" onPress={() => { tick(); onNew(); }} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  words: { flexDirection: 'row', alignItems: 'center', gap: 7, height: '100%' },
  end: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.4, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 34, paddingHorizontal: 11, borderRadius: 17, borderWidth: 1.1 },
  more: { width: 34, paddingHorizontal: 0, justifyContent: 'center' },
});
