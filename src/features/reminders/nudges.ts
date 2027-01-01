import { useQuery } from '@tanstack/react-query';
import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { today } from '@/lib/dates';
import { run, supabase } from '@/lib/supabase';
import { reached, setAddress } from './address';
import { phone } from './phone';
import { quietUntil, type NudgeKind } from './plan';
import { useReminders } from './store';

export const nudgeKinds: { value: NudgeKind; label: string; detail: string }[] = [
  { value: 'us', label: 'The two of you', detail: 'Wanting to talk, ideas, check-ins, a flare' },
  { value: 'games', label: 'Games', detail: 'Starting one, and every move' },
  { value: 'doing', label: 'What they’re doing', detail: 'Starting something, and getting it done' },
  { value: 'todos', label: 'To-dos', detail: 'New ones, and the ones for you' },
  { value: 'calendar', label: 'Calendar', detail: 'What is new, moved or off' },
  { value: 'house', label: 'Shopping and home', detail: 'Shopping, meals, notes' },
  { value: 'kids', label: 'Kids', detail: 'Jobs, wishes, what they’d like to do' },
];

interface Nudge { id: string; kind: NudgeKind; title: string; body: string; url: string; tag: string }
/** Older than this is no news any more. */
const fresh = 15 * 60_000;
const waiting = () => run(supabase.from('nudges').select('id, kind, title, body, url, tag').is('seen_at', null)
  .gte('created_at', new Date(Date.now() - fresh).toISOString()).order('created_at').returns<Nudge[]>());

/** Lets this phone hear what the other one does, also when the app is closed. */
export function NudgeKeeper({ me }: { me: string }) {
  const { user, settings: { off, silent, quiet, show, on, asked } } = useReminders();
  const ready = user === me && asked;
  const path = usePathname();
  useEffect(() => { phone.on(path); }, [path]);
  const kinds = off.join();
  useEffect(() => {
    if (!ready) return;
    const tell = async () => {
      const found = await phone.address();
      if (!found) return;
      const works = await run(supabase.rpc('keep_phone', { phone: found, off_kinds: kinds ? kinds.split(',') : [], quiet: quietUntil({ silent, quiet }, today()), say: show }));
      setAddress(found, works === true);
    };
    void tell().catch(() => {});
    // They may have allowed it in the phone's settings meanwhile.
    const listener = AppState.addEventListener('change', (s) => { if (s === 'active') void tell().catch(() => {}); });
    return () => listener.remove();
  }, [ready, kinds, silent, quiet, show, on]);

  // If messages don't get through to this phone, they come up as long as the app is open.
  const news = useQuery({ queryKey: ['nudges'], queryFn: waiting, enabled: ready }).data;
  const told = useRef(new Set<string>());
  useEffect(() => {
    const now = (news ?? []).filter((n) => !told.current.has(n.id));
    if (!now.length) return;
    now.forEach((n) => told.current.add(n.id));
    void supabase.from('nudges').update({ seen_at: new Date().toISOString() }).in('id', now.map((n) => n.id)).then(() => {});
    if (reached() || quietUntil({ silent, quiet }, today())) return;
    // Several of the same are one.
    const last = new Map(now.filter((n) => !kinds.split(',').includes(n.kind)).map((n) => [n.tag, n]));
    for (const n of last.values()) void phone.show({ id: n.tag, title: show ? n.title : 'Something new for you', body: show ? n.body : 'Only the two of you can see it.', url: n.url }).catch(() => {});
  }, [news, kinds, silent, quiet, show]);
  return null;
}
