import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Press } from '@/components/motion';
import { IconButton, T, useLook } from '@/components/ui';
import { UrgencyDot } from '@/components/badge';
import { Sheet } from '@/components/forms';
import { onlyMe, useCouple, useMine } from '@/features/account/session';
import { openAdd } from '@/features/add/open';
import { forgotten, howLong as howLongSince } from '@/features/busy/busy';
import { BusySheet } from '@/features/busy/card';
import { useBusy } from '@/features/busy/provider';
import { useNow } from '@/features/clock/store';
import { useSilent } from '@/features/reminders/store';
import { useAction } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { DayMark } from '@/lib/types';
import type { Area } from '@/theme';
import { saveMark } from './api';
import { LeftSheet, useLeft } from './left';
import { freeFrom, piecesOf, type Piece } from './pieces';
import { hourLater, roomFrom, taskLength, toTime, type Loose, type Slot, toMinute } from './plan';
import { evening, ringOf, ticks, timeAt, type Dot, type Ring } from './rings';
import { asSlot, SlotSheet, useTickSlot } from './slot-sheet';
import type { Day } from './use-day';
import { callFlow, useMorning } from './use-morning';
import { names, useAhead } from './view';
import { askUntil } from './yesterday';

export const keyOf = (d: Dot) => `${d.day}${d.slot.id}`;
const belongs = (focus: Area, area: Area, { slot }: Dot) => (focus === 'calendar' ? slot.kind === 'event' || slot.kind === 'work' : area === focus || (focus === 'household' && area === 'kids'));
const howLong = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60}` : ''}`);
/** Someone who looked at something and left finds the usual again. */
const forgets = 15_000;

export interface Part extends Piece { key: string; area: Area; /** Not what someone looks at now. */ dim: boolean; lit: boolean }

/** What Home is about at this moment, whatever it looks like: what someone is doing, what comes next, or what they touch. With the words, the buttons and everything that is still to come. */
export function useMoment(all: Day, onOpen: () => void) {
  const { me, couple } = useCouple();
  const view = useAhead(all);
  const busy = useBusy();
  const tickSlot = useTickSlot(today(), all);
  const clock = useNow(false);
  const { waiting, started } = useMorning();
  const left = useLeft();
  const onClock = useOnClock(all);
  const [before, setBefore] = useState(false);
  const silent = useSilent();
  const [pick, setPick] = useState<string | null>(null);
  const [focus, setFocus] = useState<Area | null>(null);
  const [sheet, setSheet] = useState<{ slot: Slot; day: 0 | 1 } | null>(null);
  const [more, setMore] = useState(false);
  const [list, setList] = useState<Ring | null>(null);
  useEffect(() => { if (!pick) return; const timer = setTimeout(() => setPick(null), forgets); return () => clearTimeout(timer); }, [pick]);
  const minute = all.minute ?? 0;
  const { relationshipId } = useMine();
  const { act } = useAction();
  /** What was just put later, and how it was before. */
  const [moved, setMoved] = useState<{ key: string; to: string; was: DayMark } | null>(null);
  const shifted = moved && moved.key === pick ? moved : null;
  const own = (s: Pick<Slot, 'person'>) => !s.person || s.person === me.id;
  const move = async (key: string, dot: Dot) => {
    const { slot } = dot;
    const to = hourLater(slot, all.slots.filter((s) => s.id !== slot.id && !s.done && own(s)), minute);
    // Not over midnight: then they choose themselves.
    if (to === null) return open(dot);
    tick();
    const mark = all.marks.find((m) => m.item_id === slot.id);
    const was = { day: today(), item_id: slot.id, at: mark?.at ?? null, minutes: mark?.minutes ?? null, state: mark?.state ?? null };
    if (await act(() => saveMark(relationshipId, { ...was, at: toTime(to), state: null }))) { setMoved({ key, to: toTime(to), was }); setPick(key); }
  };
  const putBack = async () => { if (!moved) return; tick(); if (await act(() => saveMark(relationshipId, moved.was))) setPick(null); };

  const found = piecesOf(view.dots.filter((d) => view.areaOf(d)), minute).map((p) => ({ ...p, key: keyOf(p.dot), area: view.areaOf(p.dot)! }));
  // On the rings all of today has its place, also what is over.
  const whole = view.whole.filter((d) => view.areaOf(d)).map((dot) => ({ dot, from: 0, to: 0, lane: 0, lanes: 1, key: keyOf(dot), area: view.areaOf(dot)! }));
  const inFocus = (p: (typeof found)[number]) => !focus || belongs(focus, p.area, p.dot);
  const chosen = [...found, ...whole].find((p) => p.key === pick);
  const running = !chosen && !focus ? busy.mine : undefined;
  const next = focus ? found.find(inFocus) : found.find((p) => view.next && p.key === keyOf(view.next));
  const greet = waiting && all.routine.length > 0 && !chosen && !focus && !running;
  // Over, and nobody ticked it off: Flow asks, what was last first. Never about work.
  // Not about anything from before the day began: that isn't what someone who just got up wants to hear.
  // First what is open from yesterday, for who fell asleep before they could say so. That is a quiet question, so it is there with Do Not Disturb too.
  const open_ = greet || chosen || focus || running || minute >= askUntil ? [] : left.items;
  const asked = open_.length || greet || chosen || focus || running || silent ? undefined
    : whole.filter((p) => p.dot.past === 'open' && !(started && p.dot.slot.from < toMinute(started.up)) && p.area !== 'business' && own(p.dot.slot)).sort((a, b) => b.dot.slot.to - a.dot.slot.to)[0];
  const ringOfIt = (l: Loose) => ringOf(l, me.id, couple);
  const anytime = all.anytime.filter((l) => view.shown.includes(ringOfIt(l)));
  const untimed = [...anytime, ...all.later.filter((l) => view.shown.includes(ringOfIt(l)))];
  // Nothing more at a time today: then what can be done at any time. Work is never next, unless someone looks at it.
  const loose = asked || open_.length || chosen || running || (next && !next.dot.day) || minute >= evening ? undefined : anytime.find((l) => own(l) && (focus ? ringOfIt(l) === focus : l.kind !== 'todo'));
  const about = open_.length ? undefined : chosen ?? asked ?? (running ? found.find((p) => p.dot.slot.id === running.item_id || all.entries.get(p.dot.slot.id)?.id === running.item_id) : loose ? undefined : next);
  const shownAs = (p: (typeof found)[number]): Part => ({ ...p, dim: Boolean(chosen && p.key !== chosen.key) || !inFocus(p), lit: p.key === chosen?.key });
  const [parts, ring] = [found.map(shownAs), whole.map(shownAs)];

  const open = (dot: { slot: Slot; day: 0 | 1 }) => { tick(); const known = (dot.day ? view.tomorrow : all).entries.get(dot.slot.id); if (known) known.open(); else setSheet(dot); };
  const canTick = (dot: Dot) => !dot.day && own(dot.slot) && !dot.slot.done && ticks(dot.slot);
  const openLoose = (l: Loose) => { tick(); setSheet({ slot: asSlot(l), day: 0 }); };
  const done = (slot: Pick<Slot, 'id' | 'title' | 'kind' | 'done'>) => { tick(); setPick(null); void tickSlot({ ...slot, done: false }); };

  const slot = about?.dot.slot;
  const title = greet ? 'Start my day' : open_.length ? (open_.length > 2 ? `${open_.length} things` : open_.map((l) => l.title).join(' and ')) : slot?.title ?? running?.title ?? loose?.title ?? (focus ? 'Nothing to come' : 'Nothing planned');
  const caption = greet ? 'Good morning' : open_.length ? 'Yesterday, done?' : asked ? 'Done?' : shifted ? `Moved to ${shifted.to}` : chosen ? `${chosen.dot.day ? 'Tomorrow ' : ''}${toTime(slot!.from)}${slot!.open ? '' : ` to ${toTime(slot!.to)}`}` : running ? `You’re on: ${forgotten(running, clock) ? 'still at it?' : howLongSince(running, clock)}` : loose ? 'Any time today' : focus && !slot ? names[focus]
    : !slot ? 'Today' : about!.dot.away <= 0 ? 'Now' : `${about!.dot.day ? 'Tomorrow' : 'At'} ${toTime(slot.from)}`;
  const says = greet || open_.length ? '' : running ? (forgotten(running, clock) ? 'Still at it?' : howLongSince(running, clock)) : slot ? [slot.open ? '' : howLong(slot.to - slot.from), names[about!.area]].filter(Boolean).join(', ') : loose ? names[ringOfIt(loose)] : focus ? '' : 'Tap an empty time to add something';
  const startable = slot && !about!.dot.day ? all.startable(slot) : loose ? all.startable(asSlot(loose)) : null;
  const start = () => { tick(); callFlow(); };
  const press = greet ? start : open_.length ? () => { tick(); setBefore(true); } : chosen ? () => open(chosen.dot) : running ? () => setMore(true) : asked ? onOpen : loose ? () => openLoose(loose) : onOpen;
  const label = greet ? 'Start my day' : open_.length ? `Open from yesterday: ${title}` : chosen ? `Open ${title}` : running ? `More about ${title}` : asked ? `Is ${title} done? Open today` : loose ? `Open ${title}` : `Unfold your day. ${caption}: ${title}`;
  const buttons: Button_[] = greet ? [{ label: 'Start', name: 'Start the day', full: true, onPress: start }]
    : open_.length ? [{ label: 'Yes', name: `Yes, ${title} ${open_.length > 1 ? 'are' : 'is'} done`, full: true, onPress: () => void left.done(open_) }, open_.length > 1 ? { label: 'Look', name: 'Look at what is open from yesterday', onPress: () => { tick(); setBefore(true); } } : { label: 'No', name: `No, leave ${title}`, onPress: () => left.leave(open_) }]
    : asked ? [{ label: 'Yes', name: `Yes, ${title} is done`, full: true, onPress: () => done(slot!) }, { label: 'Move', name: `Move ${title} an hour`, onPress: () => void move(asked.key, asked.dot) }, ...(startable ? [{ label: 'Doing it', name: `Doing ${title} now`, onPress: () => { tick(); busy.start(startable); } }] : [])]
    : shifted ? [{ label: 'Undo', name: `Put ${title} back`, onPress: () => void putBack() }, { label: 'OK', name: 'That’s fine', full: true, onPress: () => { tick(); setPick(null); } }]
    : chosen ? [...(chosen.dot.slot.done && own(chosen.dot.slot) && ticks(chosen.dot.slot) ? [{ label: 'Not done', name: `${title} isn’t done after all`, onPress: () => { tick(); setPick(null); void tickSlot({ ...slot!, done: true }); } }] : []), ...(canTick(chosen.dot) ? [{ label: 'Done', name: `Complete ${title}`, full: true, onPress: () => done(slot!) }] : []), { label: 'Open', name: `Open ${title}`, onPress: () => open(chosen.dot) }]
      : focus ? [{ label: 'Show all', onPress: () => { tick(); setFocus(null); } }]
        : running ? [{ label: 'End', name: `End ${title}`, full: true, onPress: busy.stop }, { label: 'More', name: `More about ${title}`, onPress: () => { tick(); setMore(true); } }]
          : [...(startable ? [{ label: 'Timer', name: `Timer for ${title}`, full: true, onPress: () => { tick(); busy.start(startable); } }] : []), ...(about && canTick(about.dot) ? [{ label: 'Move', name: `Move ${title} an hour`, onPress: () => void move(about.key, about.dot) }] : loose ? [{ label: 'Done', name: `Complete ${title}`, onPress: () => done(asSlot(loose)) }] : [])];

  /** Someone touched an empty time, so many minutes from now. */
  const add = (away: number) => {
    const { day, minute: time } = timeAt(minute, away);
    tick();
    openAdd({ kind: focus === 'us' ? 'event' : focus === 'business' ? 'work' : 'todo', day: addDays(today(), day), minute: time, who: focus !== 'me' ? null : couple ? onlyMe : me.id });
  };
  const look = (key: string | null) => { if (key !== pick) { tick(); setPick(key); } };

  // The next time that is free, and what has no time. What Home is about already isn't said twice.
  const said = [running?.item_id, loose?.id];
  const free = freeFrom(all.slots.filter((s) => !s.done && own(s)), minute);
  const fits = [...anytime, ...all.later.filter((l) => view.shown.includes(ringOfIt(l)))].filter((l) => own(l) && !said.includes(l.id));
  const freeSays = !free ? 'A full day' : free.from <= minute ? (free.open ? 'Free from now on' : `Free until ${toTime(free.to)}`) : free.open ? `Free from ${toTime(free.from)}` : `Free from ${toTime(free.from)} to ${toTime(free.to)}`;

  return {
    parts, /** The same for the rings, with what is over. */ ring, shown: view.shown, about: [...parts, ...ring].find((p) => p.key === about?.key), today: onOpen, asked: Boolean(asked) || open_.length > 0, minute, caption, title, says, press, label, buttons, open, done, canTick, add, look, pick,
    free: free ? { from: free.from, says: freeSays } : { from: minute, says: freeSays }, fits, openLoose,
    /** What has no time, by whose it is: for today first, then for whenever. */
    anytime: (ring: Ring) => untimed.filter((l) => ringOfIt(l) === ring), list: (ring: Ring) => { tick(); setList(ring); },
    /** Of today, without a time and theirs to do. */ mine: anytime.filter((l) => own(l) && l !== loose),
    /** Only what is about one space, for a moment. */
    hold: (area: Area) => { tick(); setPick(null); setFocus((now) => (now === area ? null : area)); },
    sheets: (
      <>
        {sheet ? <SlotSheet key={sheet.slot.id} slot={sheet.slot} day={addDays(today(), sheet.day)} all={sheet.day ? view.tomorrow : all} onClose={() => setSheet(null)} /> : null}
        {list && !sheet ? (
          <Sheet title={`${names[list]}, to do`} onClose={() => setList(null)}>
            {untimed.filter((l) => ringOfIt(l) === list).map((l) => <Fit key={l.id} item={l} onDone={own(l) ? () => done(asSlot(l)) : undefined} onOpen={() => openLoose(l)} end={own(l) ? <OnClock item={l} onPress={onClock} /> : undefined} />)}
            {untimed.some((l) => ringOfIt(l) === list) ? null : <T>All done.</T>}
          </Sheet>
        ) : null}
        {before ? <LeftSheet of={left} onClose={() => setBefore(false)} /> : null}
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
      {of.buttons.slice(0, of.asked ? 3 : most).map((b) => (
        <Press key={b.label} accessibilityRole="button" accessibilityLabel={b.name ?? b.label} hitSlop={7} onPress={b.onPress}
          style={[styles.button, large && styles.large, of.asked && (large ? styles.three : styles.tight), b.full ? { backgroundColor: home.fill, borderColor: home.fill } : { borderColor: home.rim }]}>
          <T strong size={large ? 14.5 : 13.5} color={b.full ? home.on : colors.ink} allowFontScaling={false}>{b.label}</T>
        </Press>
      ))}
    </View>
  );
}

/** Gives a to-do the next free time of today, so that it stands on its ring. In the last half hour if the day is full. */
export function useOnClock(all: Day) {
  const { me, relationshipId } = useMine();
  const { act, busy } = useAction();
  return (item: Loose) => {
    if (busy) return;
    const now = all.minute ?? 0;
    // Not in the night, and on the quarter.
    const from = Math.max(9 * 60, Math.ceil((now + 5) / 15) * 15);
    const at = roomFrom(from, taskLength, all.slots.filter((s) => !s.done && (!s.person || s.person === me.id)));
    tick();
    void act(() => saveMark(relationshipId, { day: today(), item_id: item.id, at: toTime(Math.min(at ?? 23 * 60 + 30, 23 * 60 + 30)), minutes: all.marks.find((m) => m.item_id === item.id)?.minutes ?? null, state: null })).then((ok) => { if (ok) success(); });
  };
}
export function OnClock({ item, onPress }: { item: Loose; onPress: (item: Loose) => void }) {
  const { accents } = useLook();
  return <IconButton name="clock" label={`Put ${item.title} on the clock`} color={accents.home.strong} onPress={() => onPress(item)} />;
}

/** A to-do without a time: tick it off, or look at it. */
export function Fit({ item, onDone, onOpen, end }: { item: Loose; onDone?: () => void; onOpen: () => void; end?: ReactNode }) {
  const { accents } = useLook();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {onDone ? <Tick label={item.title} color={accents.home.strong} onPress={onDone} /> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={`Look at ${item.title}`} style={{ flex: 1, minHeight: 40, justifyContent: 'center' }} onPress={onOpen}><T size={15} numberOfLines={1}>{item.title}</T></Pressable>
      {item.urgency ? <UrgencyDot value={item.urgency} /> : null}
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
  /** Three next to each other. */
  tight: { paddingHorizontal: 12 },
  three: { paddingHorizontal: 18 },
  tick: { width: 30, height: 36, justifyContent: 'center' },
});
