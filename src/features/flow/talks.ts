import { useQuery } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';
import { queryClient, refresh } from '@/lib/data';
import { errorMessage } from '@/lib/errors';
import { announce } from '@/lib/live';
import { run, supabase } from '@/lib/supabase';
import { overdue, titleFor, uuid } from './talk';

/** What a talk is with. Each has talks of its own. */
export type Topic = { kind: 'flow' } | { kind: 'prepare' } | { kind: 'business'; business_id: string } | { kind: 'target'; pot_id: string | null };
/** A question that waits for its answer. `keep`: what it takes to make sense of the answer later. */
interface Ask { id: string; text: string; at: string; keep?: unknown; error?: string }
interface Talk<T> { id: string; title: string; turns: T[]; asked: Ask | null; answer: { id: string; said?: unknown; error?: string } | null; said_at: string }
/** Where the server puts the answer, for if nobody is there anymore to hear it. */
export interface PutAway { id: string; ask: string }

interface How<T, R> {
  topic: Topic;
  /** False while something `hear` needs is still loading. */
  ready?: boolean;
  /** Gets everything for a question, and gives what `hear` needs later and the call itself. */
  ask: (turns: T[]) => Promise<{ keep?: unknown; call: (talk: PutAway) => Promise<R> }>;
  /** Makes a turn of an answer. `away`: the app was closed in the meantime. */
  hear: (said: R, turns: T[], keep: unknown, away: boolean) => Promise<T> | T;
}

const keyOf = (topic: Topic) => ['flow-talks', topic.kind, topic.kind === 'business' ? topic.business_id : topic.kind === 'target' ? topic.pot_id : null];
const columns = 'id, title, turns, asked, answer, said_at';
const table = () => supabase.from('flow_talks');
const about = (topic: Topic) => (topic.kind === 'business' ? { business_id: topic.business_id } : topic.kind === 'target' ? { pot_id: topic.pot_id } : {});
/** The talks about something, the last one first. */
const talksOf = (topic: Topic, what: string) => {
  const all = table().select(what).eq('kind', topic.kind);
  const some = topic.kind === 'business' ? all.eq('business_id', topic.business_id) : topic.kind !== 'target' ? all : topic.pot_id ? all.eq('pot_id', topic.pot_id) : all.is('pot_id', null);
  return some.order('said_at', { ascending: false });
};

/** Talks that are ahead of what is saved, wherever in the app someone is meanwhile. `busy`: this phone is still working on it. */
const ahead = new Map<string, { of: string; talk: Talk<unknown>; busy: boolean; saved: boolean }>();
const newest = (of: string) => [...ahead.values()].filter((a) => a.of === of).map((a) => a.talk).sort((a, b) => b.said_at.localeCompare(a.said_at))[0];

export function useTalk<T, R>({ topic, ready = true, ask, hear }: How<T, R>) {
  const key = keyOf(topic);
  const of = JSON.stringify(key);
  /** The one that was opened. Nothing: the last one. Null: a new one. */
  const [chosen, setChosen] = useState<string | null>();
  const id = chosen ?? 'last';
  const query = useQuery<Talk<T> | null>({
    queryKey: [...key, id], enabled: chosen !== null, staleTime: 0,
    queryFn: async () => {
      const here = (id === 'last' ? newest(of) : ahead.get(id)?.talk) as Talk<T> | undefined;
      if (here) return here;
      const [found] = await run((id === 'last' ? talksOf(topic, columns).limit(1) : table().select(columns).eq('id', id)).returns<Talk<T>[]>());
      // Something may have been asked while this was loading.
      return ((id === 'last' ? newest(of) : ahead.get(id)?.talk) as Talk<T> | undefined) ?? found ?? null;
    },
    refetchInterval: ({ state: { data } }) => (data?.asked && !data.asked.error ? 4000 : false),
  });
  const list = useQuery({ queryKey: [...key, 'list'], queryFn: () => run(talksOf(topic, 'id, title, said_at').limit(50).returns<Pick<Talk<T>, 'id' | 'title' | 'said_at'>[]>()) }).data ?? [];
  const talk = chosen === null ? null : query.data ?? null;

  const put = (next: Talk<T>, busy: boolean, saved: boolean) => {
    ahead.set(next.id, { of, talk: next, busy, saved });
    queryClient.setQueryData([...key, next.id], next);
    if (newest(of)?.id === next.id) queryClient.setQueryData([...key, 'last'], next);
  };
  const save = async (next: Talk<T>, saved: boolean) => {
    const { turns, asked, answer, said_at } = next;
    await run(saved ? table().update({ turns, asked, answer, said_at }).eq('id', next.id).select('id').single()
      : table().insert({ id: next.id, kind: topic.kind, ...about(topic), title: next.title, turns, asked, answer, said_at }).select('id').single());
  };
  /** Saved, so what is saved counts again. */
  const level = (next: Talk<T>) => { ahead.delete(next.id); void queryClient.invalidateQueries({ queryKey: key }); };
  const fail = async (next: Talk<T>, error: unknown, saved: boolean) => {
    const failed = { ...next, answer: null, asked: { ...next.asked!, keep: undefined, error: errorMessage(error) } };
    put(failed, false, saved);
    // Without a connection, it stays on this phone until it is tried again.
    if (saved) await save(failed, true).then(() => level(failed), () => {});
  };
  const settle = async (next: Talk<T>, said: R, away: boolean) => {
    const turns = said_(next);
    const heard = await hear(said, turns, next.asked!.keep, away);
    const done = { ...next, turns: [...turns, heard].slice(-100), asked: null, answer: null };
    put(done, false, true);
    await save(done, true).then(() => level(done), () => {});
    announce();
    void refresh();
  };

  /** Says something. An answer comes in the talk, also when the page was left. */
  const say = async (text: string) => {
    const words = text.trim();
    const last = talk ? ahead.get(talk.id) : undefined;
    if (last?.busy || (talk?.asked && !talk.asked.error)) return;
    let saved = Boolean(talk) && last?.saved !== false;
    const at = new Date().toISOString();
    let next: Talk<T> = { id: talk?.id ?? uuid(), title: talk?.title ?? titleFor(words), turns: talk?.turns ?? [], answer: null, asked: { id: uuid(), text: words, at }, said_at: at };
    put(next, true, saved);
    if (chosen === null) setChosen(next.id);
    try {
      const { keep, call } = await ask(said_(next));
      next = { ...next, asked: { ...next.asked!, keep } };
      await save(next, saved);
      saved = true;
      put(next, true, true);
      void queryClient.invalidateQueries({ queryKey: [...key, 'list'] });
      const said = await call({ id: next.id, ask: next.asked!.id });
      await settle(next, said, false);
    } catch (error) {
      // The connection broke, but the server goes on. Its answer is waited for below.
      if (saved && !(error as { code?: string } | null)?.code) level(next);
      else await fail(next, error, saved);
    }
  };

  /** Picks up an answer that came while nobody was there. */
  const look = useEffectEvent(() => {
    if (!talk?.asked || talk.asked.error || ahead.has(talk.id) || !ready) return;
    const { answer, asked } = talk;
    if (answer?.id === asked.id) {
      put(talk, true, true);
      if (answer.error) void fail(talk, { code: answer.error }, true);
      else void settle(talk, answer.said as R, true).catch((error) => fail(talk, error, true));
    } else if (overdue(asked.at, new Date())) void fail(talk, { code: 'answer_lost' }, true);
  });
  const { dataUpdatedAt } = query;
  useEffect(() => { look(); }, [dataUpdatedAt, ready]);

  return {
    turns: talk?.turns ?? [],
    /** What was asked last and has no answer yet. */
    asked: talk?.asked ?? null,
    busy: Boolean(talk?.asked && !talk.asked.error),
    loading: chosen !== null && query.isPending,
    say,
    /** Changes something in a turn, such as what was done with it. */
    change: async (index: number, turn: T) => {
      if (!talk) return;
      const next = { ...talk, turns: talk.turns.map((old, i) => (i === index ? turn : old)) };
      put(next, false, true);
      await save(next, true);
      level(next);
    },
    others: list.filter((t) => t.id !== talk?.id),
    open: setChosen,
    startNew: () => setChosen(null),
    remove: async (gone: string) => {
      await run(table().delete().eq('id', gone));
      ahead.delete(gone);
      await queryClient.invalidateQueries({ queryKey: key });
    },
  };

  function said_(next: Talk<T>): T[] {
    return next.asked?.text ? [...next.turns, { from: 'me', text: next.asked.text } as T] : next.turns;
  }
}
