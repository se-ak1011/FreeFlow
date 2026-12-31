/** Everything here is plain sums with times, so it can be tested without a phone. Times are in milliseconds. */
export interface Alarm {
  id: string;
  /** 'HH:MM' */
  time: string;
  label: string;
  /** 1 is Monday. Without days it rings once. */
  days: number[];
  on: boolean;
  /** When it rings next, or since when it has been ringing. */
  next: number | null;
  /** Asked for a few more minutes. It rings under an id of its own, so that the alarm itself stays as it is. */
  snooze: { id: string; at: number } | null;
  /** For which mornings of the sleep schedule it is. */
  wake?: 'week' | 'end';
}
export interface Timer {
  id: string;
  label: string;
  length: number;
  /** Null while it is paused. */
  ends: number | null;
  left: number;
}
/** Counts up from a press on the clock. It never rings, so the phone needn't know about it. */
export interface Watch { /** Null while it is paused. */ since: number | null; /** What was counted before that. */ before: number }
export interface Clock { alarms: Alarm[]; timers: Timer[]; watch?: Watch | null }
/** Something that rings now. `id` is what the phone knows it by. */
export interface Ring { id: string; kind: 'alarm' | 'timer'; title: string; since: number }

export const minute = 60_000;
export const snoozeFor = 9 * minute;
export const moreTime = 5 * minute;
/** After this long it stops by itself. */
export const ringsFor = { alarm: 10 * minute, timer: 3 * minute };
export const alarmName = (a: Alarm) => a.label || 'Alarm';
export const timerName = (t: Timer) => t.label || 'Timer';

/** The first time after `now` that the clock shows `time` on one of these days. */
export function nextRing(time: string, days: number[], now: number): number {
  const [h, m] = time.split(':').map(Number);
  const from = new Date(now);
  for (let i = 0; i < 8; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, h, m);
    if (d.getTime() > now && (!days.length || days.includes(d.getDay() || 7))) return d.getTime();
  }
  return now + 7 * 24 * 60 * minute;
}

export function ringing({ alarms, timers }: Clock, now: number): Ring[] {
  const rings: Ring[] = [];
  const add = (id: string, kind: Ring['kind'], title: string, at: number | null) => { if (at !== null && at <= now && now < at + ringsFor[kind]) rings.push({ id, kind, title, since: at }); };
  for (const a of alarms) {
    if (a.on) add(a.id, 'alarm', alarmName(a), a.next);
    add(a.snooze?.id ?? '', 'alarm', alarmName(a), a.snooze?.at ?? null);
  }
  for (const t of timers) add(t.id, 'timer', timerName(t), t.ends);
  return rings;
}

/** An alarm after it rang: a repeating one waits for its next day, others are done. */
const after = (a: Alarm, now: number): Alarm => (a.days.length ? { ...a, next: nextRing(a.time, a.days, now) } : { ...a, on: false, next: null });

/** Puts away what rang while nobody looked. Timers that ran out stay, so you can see that they did. */
export const settle = (clock: Clock, now: number): Clock => ({
  ...clock,
  alarms: clock.alarms.map((a) => {
    const late = (at: number) => now >= at + ringsFor.alarm;
    const kept = a.snooze && late(a.snooze.at) ? { ...a, snooze: null } : a;
    if (!kept.on || kept.next === null) return kept;
    if (late(kept.next)) return after(kept, now);
    // The phone may be in another time zone by now.
    return kept.days.length && kept.next > now ? { ...kept, next: nextRing(kept.time, kept.days, now) } : kept;
  }),
});

/** Someone pressed Stop. */
export const stop = (clock: Clock, id: string, now: number): Clock => ({
  ...clock,
  alarms: clock.alarms.map((a) => (a.snooze?.id === id ? { ...a, snooze: null } : a.id === id && a.on && a.next !== null && a.next <= now ? after(a, now) : a)),
  timers: clock.timers.filter((t) => t.id !== id),
});

/** Someone asked for more time. */
export function again(clock: Clock, id: string, now: number, newId: string): Clock {
  const owner = clock.alarms.find((a) => a.id === id || a.snooze?.id === id);
  const stopped = owner ? stop(clock, id, now) : clock;
  return {
    ...stopped,
    alarms: stopped.alarms.map((a) => (a.id === owner?.id ? { ...a, snooze: { id: newId, at: now + snoozeFor } } : a)),
    timers: stopped.timers.map((t) => (t.id === id ? { ...t, ends: now + moreTime, left: moreTime, length: moreTime } : t)),
  };
}

/** What the phone should ring for, by id. */
export interface Plan { id: string; kind: Ring['kind']; title: string; at: number; time?: string; days?: number[] }
export function plans({ alarms, timers }: Clock, now: number): Plan[] {
  const list: Plan[] = [];
  for (const a of alarms) {
    if (a.on && a.next !== null && a.next > now) list.push({ id: a.id, kind: 'alarm', title: alarmName(a), at: a.next, time: a.time, days: a.days });
    if (a.snooze && a.snooze.at > now) list.push({ id: a.snooze.id, kind: 'alarm', title: alarmName(a), at: a.snooze.at });
  }
  for (const t of timers) if (t.ends !== null && t.ends > now) list.push({ id: t.id, kind: 'timer', title: timerName(t), at: t.ends });
  return list;
}

/** The timers that a phone still knows about. How long they were at first is lost, so they start full. */
export const found = (rings: { id: string; title: string; at: number; timer: boolean }[], now: number): Timer[] =>
  rings.filter((r) => r.timer && r.at > now).map((r) => ({ id: r.id, label: r.title === 'Timer' ? '' : r.title, length: r.at - now, ends: r.at, left: r.at - now }));

/** In minutes, because seconds that change all the time keep pulling at someone's eyes. Only the last minute counts down. */
export const leftShort = (t: Timer, now: number) => {
  const left = timeLeft(t, now);
  if (!left) return 'ready';
  if (t.ends === null) return 'paused';
  const all = Math.ceil(left / minute);
  return left < minute ? `${Math.ceil(left / 1000)} s` : all < 60 ? `${all} min` : `${Math.floor(all / 60)} h${all % 60 ? ` ${all % 60}` : ''}`;
};

/** How long it has been counting. */
export const counted = ({ since, before }: Watch, now: number) => before + (since === null ? 0 : Math.max(0, now - since));
/** A press starts it, pauses it, and lets it go on. */
export const pressed = (watch: Watch | null | undefined, now: number): Watch => (watch?.since ? { since: null, before: counted(watch, now) } : { since: now, before: watch?.before ?? 0 });

export const timeLeft = (t: Timer, now: number) => (t.ends === null ? t.left : Math.max(0, t.ends - now));

const two = (n: number) => String(n).padStart(2, '0');
/** 4:05, or 1:04:05. */
export function countdown(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** The same for what counts up: a second is only there once it is over. */
export const countUp = (ms: number) => countdown(Math.floor(ms / 1000) * 1000);

/** "in 7 hours 20 minutes" */
export function inWords(ms: number): string {
  const all = Math.max(1, Math.round(ms / minute));
  const [d, h, m] = [Math.floor(all / 1440), Math.floor(all / 60) % 24, all % 60];
  const part = (n: number, word: string) => (n ? [`${n} ${word}${n === 1 ? '' : 's'}`] : []);
  return `in ${(d ? [...part(d, 'day'), ...part(h, 'hour')] : [...part(h, 'hour'), ...part(m, 'minute')]).join(' ')}`;
}

const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function daysLabel(days: number[]): string {
  const key = [...days].sort((a, b) => a - b).join('');
  if (!key) return 'Once';
  return { 1234567: 'Every day', 12345: 'Weekdays', 67: 'Weekends' }[key] ?? [...key].map((d) => names[Number(d) - 1]).join(', ');
}

export const clockTime = (at: number) => { const d = new Date(at); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
