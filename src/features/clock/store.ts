import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { storage } from '@/lib/storage';
import { again, found, moreTime, nextRing, plans, pressed, ringing, ringsFor, settle, stop, timeLeft, type Alarm, type Clock, type Plan, type Ring, type Timer } from './clock';
import { phone } from './ring';

/** Alarms and timers belong to this phone, not to an account: they have to ring without a connection. */
const key = 'clock';
interface Saved extends Clock { /** What the phone was told, by id. */ told: Record<string, string> }

let clock: Clock | null = null;
let rings: Ring[] = [];
let told: Record<string, string> = {};
const listeners = new Set<() => void>();
let boundary: ReturnType<typeof setTimeout> | undefined;

// AlarmKit writes ids in capitals, and only finds them back that way.
const newId = () => 'XXXXXXXX-XXXX-4XXX-8XXX-XXXXXXXXXXXX'.replace(/X/g, () => Math.floor(Math.random() * 16).toString(16).toUpperCase());
const said = (p: Plan) => [p.kind, p.title, p.at, p.time, p.days?.join('')].join('|');

/** One thing after the other, so that two quick taps don't undo each other. */
let line: Promise<unknown> = Promise.resolve();
const inLine = <T,>(work: () => Promise<T>): Promise<T> => { const next = line.then(work, work); line = next.catch(() => {}); return next; };

function put(next: Clock) {
  // Looks again when something starts or stops ringing.
  clearTimeout(boundary);
  const now = Date.now();
  clock = next;
  rings = ringing(next, now);
  listeners.forEach((l) => l());
  const times = [
    ...plans(next, now).map((p) => p.at),
    ...rings.map((r) => r.since + ringsFor[r.kind]),
  ];
  if (times.length) boundary = setTimeout(() => void catchUp(), Math.min(Math.max(50, Math.min(...times) - now + 20), 2 ** 31 - 1));
}

const save = () => storage.setItem(key, JSON.stringify({ ...clock!, told } satisfies Saved));

/** Writes it down, and tells the phone what changed. Something it refuses is tried again the next time. */
async function tell() {
  if (!clock) return;
  // First of all: someone may close the app the moment they started a timer.
  await save();
  const before = JSON.stringify(told);
  const now = Date.now();
  const list = plans(clock, now);
  const stays = new Set([...list.map((p) => p.id), ...ringing(clock, now).map((r) => r.id)]);
  for (const id of Object.keys(told)) {
    if (stays.has(id)) continue;
    try { await phone.cancel(id); delete told[id]; } catch { /* next time */ }
  }
  for (const plan of list) {
    if (told[plan.id] === said(plan)) continue;
    try {
      if (told[plan.id]) await phone.cancel(plan.id);
      delete told[plan.id];
      await phone.set(plan);
      told[plan.id] = said(plan);
    } catch { /* not allowed, or an older iPhone: the page says so */ }
  }
  if (JSON.stringify(told) !== before) await save();
}

const read = (saved: string | null): Partial<Saved> => { try { return saved ? JSON.parse(saved) as Partial<Saved> : {}; } catch { return {}; } };
async function load(): Promise<Clock> {
  if (clock) return clock;
  const saved = await storage.getItem(key);
  const rings_ = await phone.known().catch(() => []);
  // If it was lost here, the phone still knows which timers it will ring for.
  const { told: before = {}, alarms = [], timers = found(rings_, Date.now()), watch = null } = read(saved);
  const known = new Set(rings_.map((r) => r.id));
  // What the phone forgot, such as after moving to a new one, it is told again.
  told = Object.fromEntries(Object.entries(before).filter(([id]) => known.has(id)));
  return { alarms, timers, watch };
}

/** Catches up with the phone: what was pressed on the lock screen, and what rang in the meantime. */
export const catchUp = () => inLine(async () => {
  let next = await load();
  const now = Date.now();
  for (const tap of await phone.taps().catch(() => [])) next = tap.what === 'again' && now - tap.at < ringsFor.alarm ? again(next, tap.id, now, newId()) : stop(next, tap.id, now);
  put(settle(next, now));
  await tell();
}).catch(() => {}); // such as storage that is still locked: the next look tries again

const change = (how: (clock: Clock, now: number) => Clock) => inLine(async () => {
  const before = await load();
  put(how(before, Date.now()));
  await tell();
}).catch((error) => notify(errorMessage(error)));

/** Keeps the clock going for as long as the app is open. */
export function useClockwork() {
  useEffect(() => {
    let retry: ReturnType<typeof setTimeout> | undefined;
    // Straight after starting, a phone can't always read what is stored yet.
    const look = (tries: number) => void catchUp().then(() => { if (!clock && tries) retry = setTimeout(() => look(tries - 1), 700); });
    look(8);
    const tapped = phone.onTap(() => void catchUp());
    const state = AppState.addEventListener('change', (s) => { if (s === 'active') void catchUp(); });
    return () => { tapped(); state.remove(); clearTimeout(boundary); clearTimeout(retry); };
  }, []);
}

const none: Clock = { alarms: [], timers: [] };
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useClock = () => useSyncExternalStore(listen, () => clock ?? none, () => none);
/** What rings right now. */
export const useRings = () => useSyncExternalStore(listen, () => rings, () => rings);

/** The time, renewed while `on` often enough to count seconds. */
export function useNow(on = true) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), on ? 250 : 5000);
    return () => clearInterval(timer);
  }, [on]);
  return now;
}

const timers = (how: (t: Timer, now: number) => Timer) => (id: string) => change((c, now) => ({ ...c, timers: c.timers.map((t) => (t.id === id ? how(t, now) : t)) }));
export const startTimer = (length: number, label = '') => change((c, now) => ({ ...c, timers: [...c.timers, { id: newId(), label, length, ends: now + length, left: length }] }));
export const nameTimer = (id: string, label: string) => timers((t) => ({ ...t, label }))(id);
/** A little longer than it was going to take. After it rang, from now. */
export const addTime = timers((t, now) => ({ ...t, length: t.length + moreTime, left: timeLeft(t, now) + moreTime, ends: t.ends === null ? null : Math.max(now, t.ends) + moreTime }));
export const pauseTimer = timers((t, now) => ({ ...t, left: timeLeft(t, now), ends: null }));
export const resumeTimer = timers((t, now) => ({ ...t, ends: now + t.left }));
/** A press on the clock pauses it, lets it go on, or puts it away once time is up. */
export const pressTimer = (id: string) => change((c, now) => {
  const timer = c.timers.find((t) => t.id === id);
  if (!timer || timeLeft(timer, now) === 0) return stop(c, id, now);
  return { ...c, timers: c.timers.map((t) => (t === timer ? { ...t, left: timeLeft(t, now), ends: t.ends === null ? now + t.left : null } : t)) };
});
/** Gives a timer another length, counted from now. A paused one stays paused. */
export const changeTimer = (id: string, length: number) => change((c, now) => ({ ...c, timers: c.timers.map((t) => (t.id === id ? { ...t, length, left: length, ends: t.ends === null ? null : now + length } : t)) }));
/** Counting up: a press starts it, pauses it, or lets it go on. */
export const pressWatch = () => change((c, now) => ({ ...c, watch: pressed(c.watch, now) }));
export const clearWatch = () => change((c) => ({ ...c, watch: null }));
/** Stops something that rings, or a timer that is still running. */
export const stopRing = (id: string) => change((c, now) => stop(c, id, now));
export const ringAgain = (id: string) => change((c, now) => again(c, id, now, newId()));

export type AlarmValues = Pick<Alarm, 'time' | 'label' | 'days'> & { id?: string };
export const saveAlarm = ({ id, ...values }: AlarmValues) => change((c, now) => {
  const alarm: Alarm = { ...values, id: id ?? newId(), on: true, next: nextRing(values.time, values.days, now), snooze: null };
  return { ...c, alarms: [...c.alarms.filter((a) => a.id !== id), alarm].sort((a, b) => a.time.localeCompare(b.time)) };
});
/** The alarms of the sleep schedule: one for weekdays and one for the weekend, or none. */
export const saveWake = (times: Record<'week' | 'end', string | null>) => change((c, now) => {
  const made = (['week', 'end'] as const).flatMap((wake): Alarm[] => {
    const [time, days] = [times[wake], wake === 'week' ? [1, 2, 3, 4, 5] : [6, 7]];
    return time ? [{ id: c.alarms.find((a) => a.wake === wake)?.id ?? newId(), time, label: 'Wake up', days, on: true, next: nextRing(time, days, now), snooze: null, wake }] : [];
  });
  return { ...c, alarms: [...c.alarms.filter((a) => !a.wake), ...made].sort((a, b) => a.time.localeCompare(b.time)) };
});
export const switchAlarm = (id: string, on: boolean) => change((c, now) => ({ ...c, alarms: c.alarms.map((a) => (a.id === id ? { ...a, on, next: on ? nextRing(a.time, a.days, now) : null, snooze: null } : a)) }));
export const deleteAlarm = (id: string) => change((c) => ({ ...c, alarms: c.alarms.filter((a) => a.id !== id) }));
/** For a phone that can't ring: an alarm that looks as if it is on would be worse than none. */
export const alarmsOff = () => change((c) => ({ ...c, alarms: c.alarms.map((a) => ({ ...a, on: false, next: null, snooze: null })) }));
