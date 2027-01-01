import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useCouple } from '@/features/account/session';
import { businesses } from '@/features/business/api';
import { canChange } from '@/features/business/whose';
import { useNudge } from '@/features/us/use-nudge';
import { useBirthdays } from '@/features/profile/api';
import { walletCards } from '@/features/wallet/api';
import { eventsBetween, householdNotes, openTasks } from '@/features/home/api';
import { moneyItems } from '@/features/money/api';
import { addDays, today } from '@/lib/dates';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { storage } from '@/lib/storage';
import { phone } from './phone';
import { reach, remindersFrom, usual, type Own, type Reminder, type ReminderSettings } from './plan';

/** The choices belong to this phone and this account. */
interface State { user: string | null; settings: ReminderSettings; coming: Reminder[] }
let state: State = { user: null, settings: usual, coming: [] };
const listeners = new Set<() => void>();
const put = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useReminders = () => useSyncExternalStore(listen, () => state, () => state);

/** Do Not Disturb inside the app: nothing that asks for attention shows up. */
export const useSilent = () => useReminders().settings.silent;

/** Asks once whether messages may come, without anyone having to look for it. */
async function askOnce() {
  if (state.settings.asked) return;
  const allowed = await phone.ask(true);
  await changeReminders({ asked: true, on: allowed });
}

const key = (user: string) => `reminders.${user}`;
async function load(user: string) {
  if (state.user === user) return;
  const saved = await storage.getItem(key(user));
  put({ user, settings: { ...usual, ...(saved ? JSON.parse(saved) as Partial<ReminderSettings> : {}) }, coming: [] });
}

export async function changeReminders(change: Partial<ReminderSettings>) {
  const { user, settings } = state;
  if (!user) return;
  const next = { ...settings, ...change };
  put({ settings: next });
  try { await storage.setItem(key(user), JSON.stringify(next)); } catch (error) { notify(errorMessage(error)); }
}

/** Switches reminders on, if the phone lets them through. */
export async function switchOn() {
  const allowed = await phone.ask();
  if (allowed) await changeReminders({ on: true });
  else notify('Your phone doesn’t let Free-Flow send notifications yet. Allow them in its settings, then switch this on.');
  return allowed;
}

/** Remembers a choice for one event or task. Without one it goes the usual way. */
export async function setOwn(id: string, own: Own | null) {
  // Moments that have passed are of no use any more.
  const rest = Object.entries(state.settings.own).filter(([other, o]) => other !== id && !('day' in o && o.day < today()));
  await changeReminders({ own: { ...Object.fromEntries(rest), ...(own && { [id]: own }) } });
  if (own && !('before' in own && !own.before.length) && !state.settings.on) await switchOn();
}

/** One change of the phone after the other. */
let line: Promise<unknown> = Promise.resolve();
const keep = (list: Reminder[]) => { line = line.then(() => phone.keep(list)).catch(() => {}); };
/** After signing out, nothing may show up any more. */
export const forgetReminders = () => { put({ user: null, settings: usual, coming: [] }); keep([]); };

/** Keeps the phone up to date with what is planned, for as long as the app is open. */
export function ReminderKeeper() {
  const { me, settings: { money: usesMoney, business: usesBusiness, style: { sleep } } } = useCouple();
  const { user, settings } = useReminders();
  const ready = user === me.id;
  const enabled = ready && settings.on;
  const [from, to] = reach(today());
  // Under the same names as the pages, so that a change there arrives here.
  const events = useQuery({ queryKey: ['events', 'reminders', from], queryFn: () => eventsBetween(addDays(from, -1), to), enabled }).data;
  const tasks = useQuery({ queryKey: ['tasks', 'open'], queryFn: openTasks, enabled }).data;
  const notes = useQuery({ queryKey: ['notes'], queryFn: householdNotes, enabled }).data;
  const nudge = useNudge();
  const waiting = nudge?.from === 'read' ? null : nudge;
  const people = useBirthdays();
  const told = people.map((p) => p.name + p.birthday).join();
  const cards = useQuery({ queryKey: ['wallet'], queryFn: walletCards, enabled }).data;
  const money = useQuery({ queryKey: ['money'], queryFn: moneyItems, enabled: enabled && usesMoney }).data;
  const work = useQuery({ queryKey: ['businesses'], queryFn: businesses, enabled: enabled && usesBusiness }).data;
  useEffect(() => { load(me.id).then(askOnce).catch(() => {}); }, [me.id]);
  useEffect(() => phone.onOpen((url) => router.navigate(url as Href)), []);
  useEffect(() => {
    if (!ready) return;
    if (settings.on && !settings.silent && !(events && tasks && notes && cards && (money || !usesMoney) && (work || !usesBusiness))) return;
    const plan = () => {
      const coming = remindersFrom({ events: events ?? [], tasks: tasks ?? [], notes: notes ?? [], money: usesMoney ? money ?? [] : [], businesses: usesBusiness ? (work ?? []).filter((b) => canChange(b, me.id)) : [], people, cards, sleep, nudge: waiting }, me.id, settings, Date.now());
      put({ coming });
      keep(coming);
    };
    plan();
    const listener = AppState.addEventListener('change', (s) => { if (s === 'active') plan(); });
    return () => listener.remove();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `told` is what is in `people`, which is made anew each time, and so is `waiting`
  }, [waiting?.id, waiting?.title, told, ready, settings, events, tasks, notes, cards, money, usesMoney, work, usesBusiness, sleep, me.id]);
  return null;
}
