import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { UrgencyDot } from '@/components/badge';
import { Few, Item, useWayIn } from '@/components/board';
import { Segments } from '@/components/forms';
import { themed } from '@/components/look';
import { Press } from '@/components/motion';
import { usePin } from '@/components/pinned';
import { Button, Card, Icon, T, useAccent, useLook } from '@/components/ui';
import { StartButton, useBusy } from '@/features/busy/provider';
import { fromDay, today } from '@/lib/dates';
import { onBackground, space } from '@/theme';
import { useSettings } from '@/features/account/session';
import { openAdd } from '@/features/add/open';
import { Ahead } from '@/features/calendar/ahead';
import { spaceOfSlot } from '@/features/spaces/of';
import { Arch } from './arch';
import { Rings } from './rings-view';
import { isClock, topOf } from './tops';
import { OneRingCard } from './one-ring';
import { onlyFor, partOf, parts, toTime, type Slot } from './plan';
import { stretches } from './sky';
import { useTickSlot } from './slot-sheet';
import { useDay, useWhose } from './use-day';
import { callFlow, useMorning } from './use-morning';

/** So many lines in each part of the day. The rest is on the page. */
const most = 3;

export function useSlotColor() {
  const { accents, mode } = useLook();
  return (slot: Slot) => slot.color ?? (slot.kind === 'routine' ? accents.home.strong : slot.kind === 'want' ? accents.us.strong
    : mode === 'dark' ? '#B9B1CA' : '#7C7494');
}

/** Today at a glance, at the top of Home: an arch from morning to night, with the three parts of the day under it. */
export function DayCard() {
  const styles = useStyles();
  const accent = useAccent();
  const { start, accents } = useLook();
  const { settings } = useSettings();
  const top = topOf(settings.style.top);
  // In one picture with the spaces there is only room for the arch itself.
  const tight = start === 'picture';
  const { whose, person, choose, options } = useWhose();
  const all = useDay(today());
  const day = { ...all, slots: onlyFor(all.slots, person), allDay: onlyFor(all.allDay, person) };
  const tickSlot = useTickSlot(today(), all);
  const busy = useBusy();
  const { waiting } = useMorning();
  // Everything someone has to do themselves, also what didn't fit in the day.
  const own = person ? all.loose.filter((l) => l.person === person && !all.marks.some((m) => m.item_id === l.id && m.state === 'skipped')) : [];
  const now = day.minute ?? 0;
  const ahead = day.slots.filter((s) => !s.done && s.to > now);
  // Something of your own within the hour goes first: it can be started with one press.
  const mine = busy.mine ? undefined : ahead.find((s) => s.from <= now + 60 && all.startable(s));
  const next = mine ?? ahead[0];
  const ready = mine && all.startable(mine);
  const when = next ? (next.from <= now ? 'Now' : isClock(top) && next.from - now <= 60 ? `In ${next.from - now} min` : `Next, ${toTime(next.from)}`) : '';
  const loading = day.loads.some((l) => l.isPending);
  const empty = !loading && !day.routine.length;
  const { open: whole, go: open, all: page } = useWayIn('/day');
  const box = usePin(whole, { title: 'Today', icon: 'sun', color: accent.strong, glaze: accent.glaze, fold: open });
  return (
    <View ref={box} collapsable={false}><Card style={{ gap: space.s }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      {ready ? <View style={{ marginLeft: -8 }}><StartButton small item={ready} /></View> : null}
      <Press accessibilityRole="button" accessibilityLabel={whole ? 'Fold up your day' : 'Unfold your day'} accessibilityState={{ expanded: whole }} aria-expanded={whole} onPress={open} style={styles.head}>
        <View style={{ flex: 1 }}>
          <T kind="heading" size={19} accessibilityRole="none">Today</T>
          <T kind="small" size={13.5} numberOfLines={1}>{(whole || top !== 'arch') && next ? `${when}: ${next.title}` : fromDay(today()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</T>
        </View>
        {day.asked.length ? <View style={[styles.asked, { backgroundColor: accent.soft }]}><Icon name="smile" size={14} color={accent.strong} /><T kind="small" size={13} color={accent.strong}>{`${day.asked.length} asked`}</T></View> : null}
        <Icon name={whole ? 'chevron-up' : 'chevron-down'} size={19} color={accent.strong} />
      </Press>
      </View>
      {whole ? page : <>
      {top === 'ring' ? <OneRingCard all={all} onOpen={open} onAdd={(ring, day, minute) => openAdd({ kind: ring === 'us' ? 'event' : ring === 'business' ? 'work' : 'todo', day, minute })} /> : top === 'rings' ? <Rings all={all} onOpen={open} /> : top === 'arch' ? null : <Ahead picture={top} />}
      {options && !tight && top === 'arch' ? <Segments name="Whose day?" options={options} value={whose} onChange={choose} /> : null}
      {day.allDay.length && (top === 'arch' || isClock(top)) ? <T kind="small" size={13} numberOfLines={2}>{`All day: ${day.allDay.map((e) => e.title).join(', ')}`}</T> : null}
      {top !== 'arch' ? null : <Pressable accessibilityRole="none" accessible={false} onPress={open}>
      <Arch minute={now} slots={day.slots} next={next?.id} middle={next ? (
        <>
          <T kind="small" size={13} color="#FFFFFF">{when}</T>
          <T kind="heading" size={18} color="#FFFFFF" accessibilityRole="none" numberOfLines={2} style={{ textAlign: 'center', paddingHorizontal: 6 }}>{next.title}</T>
        </>
      ) : <T kind="small" size={14} color="#FFFFFF" style={{ paddingBottom: 6 }}>{loading ? 'One moment…' : 'Nothing else planned'}</T>}>
      {tight ? null : <View style={styles.columns}>
        {parts.map((part) => {
          const slots = day.slots.filter((s) => partOf(s.from) === part.id);
          const here = partOf(now) === part.id;
          // What is over makes room first.
          const over = Math.max(0, Math.min(slots.length - most, slots.filter((s) => s.to <= now || s.done).length));
          const shown = slots.slice(over, over + most);
          return (
            <View key={part.id} accessible accessibilityLabel={`${part.label}: ${slots.length ? slots.map((s) => `${toTime(s.from)} ${s.title}`).join(', ') : loading ? 'loading' : 'free'}`}
              style={[styles.column, here && { backgroundColor: 'rgba(255, 255, 255, 0.13)' }]}>
              <T kind="small" size={12.5} strong color={stretches.find((s) => s.id === part.id)!.light}>{part.label}</T>
              {shown.map((s) => (
                <View key={s.id} style={[styles.slot, { borderLeftColor: onBackground(accents[spaceOfSlot(s)].strong, 'dark') }, (s.done || s.to <= now) && { opacity: 0.6 }]}>
                  <T kind="small" size={11.5} color="#FFFFFF">{toTime(s.from)}</T>
                  <T kind="small" size={13} color="#FFFFFF" numberOfLines={2} style={s.done ? { textDecorationLine: 'line-through' } : null}>{s.title}</T>
                </View>
              ))}
              {slots.length || loading ? null : <T kind="small" size={13} color="#FFFFFF">Free</T>}
              {slots.length > shown.length ? <T kind="small" size={12.5} color="#FFFFFF">{`+${slots.length - shown.length} more`}</T> : null}
            </View>
          );
        })}
      </View>}
      </Arch>
      </Pressable>}
      {person && !tight && top === 'arch' ? (
        <View style={{ gap: 2 }}>
          <T kind="small" size={12.5} strong color={accent.strong}>{whose === 'me' ? 'For you to do' : `For ${options!.at(-1)!.label} to do`}</T>
          <Few items={own}>{(l) => (
            <Item key={l.id} title={l.title} check={`Complete ${l.title}`} asks={l.kind === 'task'} onCheck={() => tickSlot({ ...l, done: false })} end={<View style={{ height: 20, justifyContent: 'center' }}><UrgencyDot value={l.urgency} /></View>} />
          )}</Few>
          {own.length || loading ? null : <T kind="small" size={13}>Nothing. Enjoy it!</T>}
        </View>
      ) : null}
      {waiting && day.routine.length ? <Button small icon="sunrise" label="Start my day" onPress={() => callFlow()} /> : null}
      {empty && (top === 'arch' || isClock(top)) ? <Button small kind="soft" icon="repeat" label="Add your daily routine" onPress={() => router.push('/routine')} /> : null}
      </>}
    </Card></View>
  );
}

const useStyles = themed(() => ({
  head: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44 },
  asked: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28, paddingHorizontal: 10, borderRadius: 14 },
  columns: { flexDirection: 'row', gap: 4, paddingHorizontal: 6 },
  column: { flex: 1, minWidth: 0, gap: 7, padding: 7, borderRadius: 14 },
  slot: { borderLeftWidth: 3, borderRadius: 2, paddingLeft: 6 },
}));
