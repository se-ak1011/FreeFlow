import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Sheet } from '@/components/forms';
import { Button, IconButton, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useTickTodo } from '@/features/business/todos';
import { saveMark, useMarks } from '@/features/day/api';
import { FinishSheet } from '@/features/home/finish';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { Activity } from '@/lib/types';
import { startActivity, stopActivity, useActivities, type Startable } from './api';
import { doing, howLong } from './busy';

interface Busy { mine?: Activity; theirs?: Activity; all: Activity[]; working: boolean; start: (item: Startable) => void; stop: () => void }
const BusyContext = createContext<Busy>({ all: [], working: false, start: () => {}, stop: () => {} });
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
  const { me, partner, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const all = useActivities();
  const marks = useMarks(today()).data ?? [];
  const tickTodo = useTickTodo();
  const [over, setOver] = useState<Activity | null>(null);
  const [finishing, setFinishing] = useState(false);
  const now = useSomeNow();
  const mine = doing(all, me.id, now);
  const start = (item: Startable) => { tick(); void act(() => startActivity(relationshipId, me.id, item)); };
  const stop = async () => {
    if (!mine || !await act(async () => {
      await stopActivity(me.id);
      // What comes back every day needs no questions: it's done.
      if (mine.kind !== 'routine') return;
      const mark = mine.day === today() ? marks.find((m) => m.item_id === mine.item_id) : undefined;
      await saveMark(relationshipId, { day: mine.day, item_id: mine.item_id!, at: mark?.at ?? null, minutes: mark?.minutes ?? null, state: 'done' });
    })) return;
    success();
    if (mine.kind === 'task' || mine.kind === 'todo') setOver({ ...mine, ended_at: new Date().toISOString() });
  };
  const close = () => { setOver(null); setFinishing(false); };
  return (
    <BusyContext value={{ mine, theirs: partner ? doing(all, partner.id, now) : undefined, all, working: busy, start, stop: () => void stop() }}>
      {children}
      {over && finishing ? <FinishSheet task={{ id: over.item_id!, title: over.title }} onClose={close} />
        : over ? (
          <Sheet title={over.title} onClose={close}>
            <T>{`That took ${howLong(over, now).replace('just started', 'less than a minute')}. Is it done?`}</T>
            <Button icon="check" label="Yes, it’s done" onPress={() => { if (over.kind === 'task') setFinishing(true); else { close(); void tickTodo(over.item_id!, true); } }} />
            <Button kind="soft" label="Not yet, I’ll go on later" onPress={close} />
          </Sheet>
        ) : null}
    </BusyContext>
  );
}

/** Starts something, or stops it if that is what you're doing. `small`: only the sign, for in a list. */
export function StartButton({ item, small, onDone }: { item: Startable; small?: boolean; /** After either, such as to close the sheet it is in. */ onDone?: () => void }) {
  const { mine, start, stop, working } = useBusy();
  const { partner } = useCouple();
  const on = Boolean(mine && item.item_id && mine.item_id === item.item_id);
  const press = () => { if (working) return; onDone?.(); if (on) stop(); else start(item); };
  if (small) return <IconButton name={on ? 'stop-circle' : 'play-circle'} label={`${on ? 'Stop' : 'Start'} ${item.title}`} onPress={press} />;
  return (
    <>
      <Button kind={on ? 'solid' : 'soft'} icon={on ? 'square' : 'play'} label={on ? 'Stop, I’m out' : 'Start, I’m on it now'} onPress={press} />
      {partner && !on ? <T kind="small">{`${partner.display_name} then sees that you’re busy with this.`}</T> : null}
    </>
  );
}
