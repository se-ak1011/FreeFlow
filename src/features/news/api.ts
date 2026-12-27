import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { todoUrgency } from '@/features/business/limits';
import { useCouple } from '@/features/account/session';
import { useMyBusinesses } from '@/features/business/whose';
import { useBridges, useCheckIns, useDoneTasks, useEvents, useHouseholdNotes, useOpenTasks, useQuickNotes, useSubmissions, useSuggestions } from '@/features/dashboard/data';
import { timed, urgencyNow } from '@/features/home/limits';
import { useRewards } from '@/features/home/rewards';
import { ideaStage } from '@/features/us/ideas';
import { bridgeStage } from '@/features/us/bridge';
import { stageOf } from '@/features/us/status';
import { useKidsWaiting } from '@/features/kids/api';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { run, supabase } from '@/lib/supabase';
import type { Area } from '@/theme';
import { collectNews, worst, type Level } from './news';

type Seen = { item_id: string; seen_at: string };
const key = ['seen'];
const poll = 45_000;

export const useSeen = () => useLive(key, () => run(supabase.from('seen').select('item_id, seen_at').gte('seen_at', addDays(today(), -30)).returns<Seen[]>()));

/** What your partner did or added since you last looked. Asked again now and then while the app is open. */
export function useNews() {
  const { me, partner } = useCouple();
  const seen = useSeen();
  const from = { open: useOpenTasks(poll).data ?? [], done: useDoneTasks(poll).data ?? [], quickNotes: useQuickNotes(poll).data ?? [], notes: useHouseholdNotes(poll).data ?? [], events: useEvents(undefined, poll).data ?? [], suggestions: useSuggestions(poll).data ?? [], rewards: useRewards(poll).data ?? [] };
  // Nothing counts as new until we know what has been seen.
  return seen.data ? collectNews({ ...from, seen: seen.data }, partner && { id: partner.id, name: partner.display_name }, me.id, today()) : [];
}

/** Remembers that you looked at something: at once here, then saved. Not worth a message if saving fails: it just stays new. */
export function useMarkSeen() {
  const client = useQueryClient();
  return useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const rows = ids.map((item_id) => ({ item_id, seen_at: new Date().toISOString() }));
    await client.cancelQueries({ queryKey: key });
    client.setQueryData<Seen[]>(key, (old = []) => [...old.filter((s) => !ids.includes(s.item_id)), ...rows]);
    const { error } = await supabase.from('seen').upsert(rows);
    if (error) void client.invalidateQueries({ queryKey: key });
  }, [client]);
}

export interface Dot { count: number; level: Level }

/** A dot for each tab with something new, urgent or waiting for you. */
export function useDots(): Partial<Record<Area, Dot>> {
  const { me } = useCouple();
  const news = useNews();
  const submissions = useSubmissions().data ?? [];
  const urgent = (useOpenTasks().data ?? []).filter((t) => urgencyNow(timed(t)) === 'red' && (!t.assigned_to || t.assigned_to === me.id));
  const now = today();
  // Reminders without a day of their own, or for later, aren't.
  const due = (useHouseholdNotes().data ?? []).filter((n) => n.kind === 'reminder' && !n.done_at && n.remind_on && n.remind_on <= now && !news.some((o) => o.id === n.id));
  const checkIn = (useCheckIns().data ?? [])[0];
  const seen = useSeen().data;
  const bridges = useBridges(poll).data ?? [];
  const toRead = seen ? bridges.filter((b) => b.finished_at && b.finished_at.slice(0, 10) >= addDays(today(), -28) && !seen.some((s) => s.item_id === b.id)) : [];
  const forUs = (checkIn && stageOf(checkIn.id, submissions, me.id) === 'answer' ? 1 : 0) + toRead.length
    + bridges.filter((b) => b.created_by !== me.id && bridgeStage(b, me.id) === 'write').length;
  const asked = (useSuggestions().data ?? []).filter((s) => ideaStage(s, me.id) === 'answer');
  const answers = news.filter((n) => n.area === 'us' && !asked.some((s) => s.id === n.id));
  const businesses = useMyBusinesses();
  const pressing = businesses.filter((b) => b.stage !== 'paused').flatMap((b) => b.business_tasks).filter((t) => !t.completed_at && todoUrgency(t) === 'red');
  const toCheck = businesses.flatMap((b) => b.business_entries).filter((e) => e.needs_review);
  const kids = useKidsWaiting();
  const dot = (levels: Level[]): Dot | undefined => (levels.length ? { count: levels.length, level: worst(levels) } : undefined);
  const of = (area: string) => news.filter((n) => n.area === area).map((n) => n.level);
  return {
    home: dot(news.map((n) => n.level)),
    household: dot([...of('household'), ...[...urgent, ...due].map(() => 'red' as const)]),
    kids: dot(Array.from({ length: kids.count }, () => 'new')),
    calendar: dot(of('calendar')),
    us: dot(Array.from({ length: forUs + asked.length + answers.length }, () => 'new')),
    business: dot([...pressing.map(() => 'red' as const), ...toCheck.map(() => 'new' as const)]),
  };
}
