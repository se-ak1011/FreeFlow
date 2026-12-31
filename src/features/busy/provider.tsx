import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { Sheet } from '@/components/forms';
import { Button, IconButton, T } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { tickTodo } from '@/features/business/todos';
import { stopRing, useClock } from '@/features/clock/store';
import { saveMark, useMarks } from '@/features/day/api';
import { useFinishTask } from '@/features/home/finish';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { Activity } from '@/lib/types';
import { startActivity, stopActivity, useActivities, type Startable } from './api';
import { doing, howLong } from './busy';
import { NextSteps } from './next';

interface Busy { mine: Activity[]; theirs: Activity[]; all: Activity[]; working: boolean; start: (item: Startable) => void; stop: (activity: Activity) => void }
const BusyContext = createContext<Busy>({ mine: [], theirs: [], all: [], working: false, start: () => {}, stop: () => {} });
/** What each of you is doing right now, and how to start or stop. */
export const useBusy = () => use(BusyContext);

/** The time, more or less: enough to know what is long over. */
function useSomeNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 5 * 60_000); return () => clearInterval(timer); }, []);
  return now;
}

/** Knows what someone is busy with on every page, and asks what came of it once they stop. */
export function BusyProvider({ children }: { children: ReactNode }) {
  const { me, partner, relationshipId } = useMine();
  const { act, busy } = useAction();
  const all = useActivities();
  const marks = useMarks(today()).data ?? [];
  const [over, setOver] = useState<Activity | null>(null);
  const [going, setGoing] = useState(false);
  const finish = useFinishTask();
  const now = useSomeNow();
  const { timers } = useClock();
  const mine = doing(all, me.id, now);
  const start = (item: Startable) => { tick(); void act(() => startActivity(relationshipId, me.id, item)); };
  const stop = async (one: Activity) => {
    if (!await act(() => stopActivity(one.id))) return;
    success();
    // Nobody wants to hear about it any more.
    for (const t of timers) if (t.label === one.title) void stopRing(t.id);
    // An appointment is over when it is over. Of the rest, only they know.
    if (one.kind !== 'event' && one.kind !== 'work') setOver({ ...one, ended_at: new Date().toISOString() });
  };
  const closed = useRef<() => void>(undefined);
  const close = () => { setOver(null); setGoing(false); setTimeout(() => closed.current?.(), 400); };
  /** Ticks it off, whatever it is. */
  const complete = async ({ kind, item_id, day, title }: Activity) => {
    if (kind === 'task') return finish({ id: item_id!, title }, new Promise<void>((resolve) => { closed.current = resolve; }));
    if (kind === 'todo') return tickTodo(item_id!, true);
    if (kind !== 'routine') return true;
    const mark = day === today() ? marks.find((m) => m.item_id === item_id) : undefined;
    return act(() => saveMark(relationshipId, { day, item_id: item_id!, at: mark?.at ?? null, minutes: mark?.minutes ?? null, state: 'done' }));
  };
  return (
    <BusyContext value={{ mine, theirs: partner ? doing(all, partner.id, now) : [], all, working: busy, start, stop: (one) => void stop(one) }}>
      {children}
      {over && going ? <Sheet title="And then?" onClose={close}><NextSteps after={over} onClose={close} /></Sheet>
        : over ? (
          <Sheet title={over.title} onClose={close}>
            <T>{`That took ${howLong(over, now).replace('just started', 'less than a minute')}. Is it done?`}</T>
            <Button icon="check" label="Yes, it’s done" onPress={() => { void complete(over); close(); }} />
            <Button kind="soft" icon="corner-down-right" label="Yes, and there’s something else to do" onPress={() => { tick(); setGoing(true); void complete(over); }} />
            <Button kind="plain" label="Not yet, I’ll go on later" onPress={close} />
          </Sheet>
        ) : null}
    </BusyContext>
  );
}

/** Starts something, or stops it if that is what you're doing. `small`: only the sign, for in a list. */
export function StartButton({ item, small, onDone }: { item: Startable; small?: boolean; /** After either, such as to close the sheet it is in. */ onDone?: () => void }) {
  const { mine, start, stop, working } = useBusy();
  const { partner } = useMine();
  const on = item.item_id ? mine.find((a) => a.item_id === item.item_id) : undefined;
  const press = () => { if (working) return; onDone?.(); if (on) stop(on); else start(item); };
  if (small) return <IconButton name={on ? 'stop-circle' : 'play-circle'} label={`${on ? 'End' : 'Start'} ${item.title}`} onPress={press} />;
  return (
    <>
      <Button kind={on ? 'solid' : 'soft'} icon={on ? 'square' : 'clock'} label={on ? 'End it' : 'Start the timer'} onPress={press} />
      {partner && !on && !item.own ? <T kind="small">{`${partner.display_name} then sees that you’re busy with this.`}</T> : null}
    </>
  );
}
