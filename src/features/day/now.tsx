import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Press } from '@/components/motion';
import { T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { openAdd } from '@/features/add/open';
import { forgotten, howLong as howLongSince } from '@/features/busy/busy';
import { BusySheet } from '@/features/busy/card';
import { useBusy } from '@/features/busy/provider';
import { useNow } from '@/features/clock/store';
import { addDays, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import type { Area } from '@/theme';
import { freeFrom, isLoose, piecesOf, type Piece } from './pieces';
import { toTime, type Loose, type Slot } from './plan';
import { timeAt, type Dot } from './rings';
import { SlotSheet, useTickSlot } from './slot-sheet';
import type { Day } from './use-day';
import { callFlow, useMorning } from './use-morning';
import { names, useAhead } from './view';

export const keyOf = (d: Dot) => `${d.day}${d.slot.id}`;
const belongs = (focus: Area, area: Area, { slot }: Dot) => (focus === 'calendar' ? slot.kind === 'event' || slot.kind === 'work' : area === focus || (focus === 'household' && area === 'kids'));
const howLong = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60}` : ''}`);
/** Someone who looked at something and left finds the usual again. */
const forgets = 15_000;

export interface Part extends Piece { key: string; area: Area; /** Not what someone looks at now. */ dim: boolean; lit: boolean }

/** What Home is about at this moment, whatever it looks like: what someone is doing, what comes next, or what they touch. With the words, the buttons and everything that is still to come. */
export function useMoment(all: Day, onOpen: () => void) {
  const { me } = useCouple();
  const view = useAhead(all);
  const busy = useBusy();
  const tickSlot = useTickSlot(today(), all);
  const clock = useNow(false);
  const { waiting } = useMorning();
  const [pick, setPick] = useState<string | null>(null);
  const [focus, setFocus] = useState<Area | null>(null);
  const [sheet, setSheet] = useState<{ slot: Slot; day: 0 | 1 } | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => { if (!pick) return; const timer = setTimeout(() => setPick(null), forgets); return () => clearTimeout(timer); }, [pick]);
  const minute = all.minute ?? 0;

  const found = piecesOf(view.dots.filter((d) => view.areaOf(d)), minute).map((p) => ({ ...p, key: keyOf(p.dot), area: view.areaOf(p.dot)! }));
  const inFocus = (p: (typeof found)[number]) => !focus || belongs(focus, p.area, p.dot);
  const chosen = found.find((p) => p.key === pick);
  const running = !chosen && !focus ? busy.mine : undefined;
  const next = focus ? found.find(inFocus) : found.find((p) => view.next && p.key === keyOf(view.next));
  const about = chosen ?? (running ? found.find((p) => p.dot.slot.id === running.item_id || all.entries.get(p.dot.slot.id)?.id === running.item_id) : next);
  const parts: Part[] = found.map((p) => ({ ...p, dim: Boolean(chosen && p !== chosen) || !inFocus(p), lit: p === chosen }));

  const open = (dot: { slot: Slot; day: 0 | 1 }) => { tick(); const known = (dot.day ? view.tomorrow : all).entries.get(dot.slot.id); if (known) known.open(); else setSheet(dot); };
  const own = (s: Pick<Slot, 'person'>) => !s.person || s.person === me.id;
  const canTick = (dot: Dot) => !dot.day && own(dot.slot) && ['task', 'todo', 'routine'].includes(dot.slot.kind);
  const done = (slot: Pick<Slot, 'id' | 'title' | 'kind' | 'done'>) => { tick(); setPick(null); void tickSlot({ ...slot, done: false }); };

  const slot = about?.dot.slot;
  const greet = waiting && all.routine.length > 0 && !chosen && !focus && !running;
  const title = greet ? 'Start my day' : slot?.title ?? running?.title ?? (focus ? 'Nothing to come' : 'Nothing planned');
  const caption = greet ? 'Good morning' : chosen ? `${chosen.dot.day ? 'Tomorrow ' : ''}${toTime(slot!.from)} to ${toTime(slot!.to)}` : running ? 'You’re on' : focus && !slot ? names[focus]
    : !slot ? 'Today' : about!.dot.away <= 0 ? 'Now' : about!.dot.away <= 60 ? `In ${about!.dot.away} min` : `${about!.dot.day ? 'Tomorrow' : 'At'} ${toTime(slot.from)}`;
  const says = greet ? '' : running ? (forgotten(running, clock) ? 'Still at it?' : howLongSince(running, clock)) : slot ? `${howLong(slot.to - slot.from)}, ${names[about!.area]}` : focus ? '' : 'Tap an empty time to add something';
  const startable = slot && !about!.dot.day ? all.startable(slot) : null;
  const start = () => { tick(); callFlow(); };
  const press = greet ? start : chosen ? () => open(chosen.dot) : running ? () => setMore(true) : onOpen;
  const label = greet ? 'Start my day' : chosen ? `Open ${title}` : running ? `More about ${title}` : `Unfold your day. ${caption}: ${title}`;
  const buttons: Button_[] = greet ? [{ label: 'Start', name: 'Start the day', full: true, onPress: start }]
    : chosen ? [...(canTick(chosen.dot) ? [{ label: 'Done', name: `Complete ${title}`, full: true, onPress: () => done(slot!) }] : []), { label: 'Open', name: `Open ${title}`, onPress: () => open(chosen.dot) }]
      : focus ? [{ label: 'Show all', onPress: () => { tick(); setFocus(null); } }]
        : running ? [{ label: 'Stop', name: `Stop ${title}`, full: true, onPress: busy.stop }, { label: 'More', name: `More about ${title}`, onPress: () => { tick(); setMore(true); } }]
          : [...(startable ? [{ label: 'Start', name: `Start ${title}`, full: true, onPress: () => { tick(); busy.start(startable); } }] : []), ...(about && canTick(about.dot) ? [{ label: 'Later', name: `Another time for ${title}`, onPress: () => open(about.dot) }] : [])];

  /** Someone touched an empty time, so many minutes from now. */
  const add = (away: number) => {
    const { day, minute: time } = timeAt(minute, away);
    tick();
    openAdd({ kind: focus === 'us' ? 'event' : focus === 'business' ? 'work' : 'todo', day: addDays(today(), day), minute: time, who: focus === 'me' ? me.id : null });
  };
  const look = (key: string | null) => { if (key !== pick) { tick(); setPick(key); } };

  // The next time that is free, and what could go there. What Home is about already isn't said twice.
  const said = [running?.item_id, slot?.id];
  const free = freeFrom(all.slots.filter((s) => !s.done && own(s) && !isLoose(s)), minute);
  const fits: (Slot | Loose)[] = [
    ...found.filter((p) => !p.dot.day && isLoose(p.dot.slot) && own(p.dot.slot)).map((p) => p.dot.slot),
    ...all.later.filter((l) => own(l) && view.shown.includes(l.kind === 'todo' ? 'business' : 'household')),
  ].filter((l, i, list) => !said.includes(l.id) && list.findIndex((o) => o.id === l.id) === i);
  const freeSays = !free ? 'A full day' : free.from <= minute ? (free.open ? 'Free from now on' : `Free until ${toTime(free.to)}`) : free.open ? `Free from ${toTime(free.from)}` : `Free from ${toTime(free.from)} to ${toTime(free.to)}`;

  return {
    parts, shown: view.shown, about: parts.find((p) => p.key === about?.key), minute, caption, title, says, press, label, buttons, open, done, canTick, add, look, pick,
    free: free ? { from: free.from, says: freeSays } : { from: minute, says: freeSays }, fits,
    openLoose: (item: Slot | Loose) => { const p = found.find((f) => f.dot.slot.id === item.id); open(p ? p.dot : { slot: { ...item, from: free?.from ?? minute, to: (free?.from ?? minute) + 30, done: false }, day: 0 }); },
    /** Only what is about one space, for a moment. */
    hold: (area: Area) => { tick(); setPick(null); setFocus((now) => (now === area ? null : area)); },
    sheets: (
      <>
        {sheet ? <SlotSheet key={sheet.slot.id} slot={sheet.slot} day={addDays(today(), sheet.day)} all={sheet.day ? view.tomorrow : all} onClose={() => setSheet(null)} /> : null}
        {more && busy.mine ? <BusySheet activity={busy.mine} onClose={() => setMore(false)} /> : null}
        {all.sheets}{view.tomorrow.sheets}
      </>
    ),
  };
}
export type Moment = ReturnType<typeof useMoment>;
interface Button_ { label: string; name?: string; full?: boolean; onPress: () => void }

/** The word above it. */
export function Caption({ of, size = 11.5 }: { of: Moment; size?: number }) {
  const { accents } = useLook();
  return <T testID="about" strong size={size} color={accents.home.strong} allowFontScaling={false} numberOfLines={1} style={{ letterSpacing: 1, textTransform: 'uppercase' }}>{of.caption}</T>;
}

/** What to do about it, with one press. */
export function MomentButtons({ of, most = 2, large }: { of: Moment; most?: number; large?: boolean }) {
  const { accents, colors } = useLook();
  const { home } = accents;
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {of.buttons.slice(0, most).map((b) => (
        <Press key={b.label} accessibilityRole="button" accessibilityLabel={b.name ?? b.label} hitSlop={7} onPress={b.onPress}
          style={[styles.button, large && styles.large, b.full ? { backgroundColor: home.fill, borderColor: home.fill } : { borderColor: home.rim }]}>
          <T strong size={large ? 14.5 : 13.5} color={b.full ? home.on : colors.ink} allowFontScaling={false}>{b.label}</T>
        </Press>
      ))}
    </View>
  );
}

/** A to-do that could go in the next free time: tick it off, or look at it. */
export function Fit({ of, item, end }: { of: Moment; item: Slot | Loose; end?: ReactNode }) {
  const { accents } = useLook();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Tick label={item.title} color={accents.home.strong} onPress={() => of.done({ ...item, done: false })} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Look at ${item.title}`} style={{ flex: 1, minHeight: 36, justifyContent: 'center' }} onPress={() => of.openLoose(item)}><T size={14} numberOfLines={1}>{item.title}</T></Pressable>
      {end}
    </View>
  );
}

export function Tick({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={`Complete ${label}`} accessibilityState={{ checked: false }} aria-checked={false} hitSlop={{ top: 4, bottom: 4, left: 8, right: 4 }} onPress={onPress} style={styles.tick}>
      <View style={{ width: 17, height: 17, borderRadius: 9, borderWidth: 1.6, borderColor: color }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 32, paddingHorizontal: 17, borderRadius: 17, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
  large: { minHeight: 40, paddingHorizontal: 24, borderRadius: 20 },
  tick: { width: 30, height: 36, justifyContent: 'center' },
});
