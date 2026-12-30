import { useState } from 'react';
import { View } from 'react-native';
import { BoardCard } from '@/components/board';
import { useLook } from '@/components/ui';
import { cardTones } from '@/components/templates';
import type { Summary } from '@/features/spaces/summaries';
import { dayLabel, toDay } from '@/lib/dates';
import { clockTime, plans, timerName, type Alarm } from './clock';
import { firstTimer } from './dial';
import { ClockLooks, LiveClock } from './live';
import { AlarmRow, AlarmSheet, MiniTimer, QuickTimers, TimerRow } from './parts';
import { useClock, useNow } from './store';
import { Counted } from './watch';

/** On Home: what is running, and a timer in one tap. */
export function ClockCard() {
  const { alarms, timers } = useClock();
  const [setting, setSetting] = useState(false);
  const [editing, setEditing] = useState<Alarm | 'new' | null>(null);
  return (
    <BoardCard title="Clock" icon="clock" tone="lilac" href="/clock" addLabel="New alarm" onAdd={() => setEditing('new')}>
      <LiveClock size={190} setting={setting} onSetting={setSetting} />
      {/* The clock shows the first one. */}
      {timers.filter((t) => t !== firstTimer(timers)).map((t) => <TimerRow key={t.id} timer={t} />)}
      {setting ? null : <QuickTimers onOther={() => setSetting(true)} />}
      {alarms.length ? <View>{alarms.filter((a) => a.on || a.snooze).slice(0, 3).map((a) => <AlarmRow key={a.id} alarm={a} onEdit={() => setEditing(a)} />)}</View> : null}
      <ClockLooks />
      {editing ? <AlarmSheet alarm={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
    </BoardCard>
  );
}

export function useClockSummary(): Summary {
  const clock = useClock();
  const { tones } = useLook();
  const now = useNow(false);
  const tone = tones[cardTones.clock] ?? tones.violet;
  const say = (at: number) => { const day = dayLabel(toDay(new Date(at))); return `${day === 'Today' ? '' : `${day === 'Tomorrow' ? 'tomorrow' : day} at `}${clockTime(at)}`; };
  const next = plans(clock, now).filter((p) => p.kind === 'alarm').sort((a, b) => a.at - b.at)[0];
  const timer = firstTimer(clock.timers);
  const alarm = next ? `Alarm ${say(next.at)}` : '';
  const counting = clock.watch ? (clock.watch.since ? 'Counting' : 'Paused') : '';
  const running = counting || !timer ? counting : timer.ends === null ? `${timerName(timer)}, paused` : timer.ends <= now ? `${timerName(timer)}: time’s up` : `${timerName(timer)} until ${clockTime(timer.ends)}`;
  return {
    detail: running || alarm || 'Timers and alarms',
    lines: [running, alarm].filter(Boolean).map((text) => ({ text })),
    short: counting ? counting : timer && timer.ends !== null && timer.ends > now ? `Until ${clockTime(timer.ends)}` : timer ? 'Timer' : next ? `Alarm ${clockTime(next.at)}` : 'Timers',
    mini: counting ? <Counted size={14} color={tone.strong} /> : timer ? <MiniTimer timer={timer} color={tone.strong} faded={tone.soft} /> : null,
  };
}
