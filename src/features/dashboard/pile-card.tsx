import { useMyBusinesses } from '@/features/business/whose';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { UrgencyDot } from '@/components/badge';
import { Few, Item } from '@/components/board';
import { Chart } from '@/components/chart';
import { useColors } from '@/components/look';
import { Card, T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { setBusinessTaskDone } from '@/features/business/api';
import { setReminderDone } from '@/features/home/api';
import { useFinishTask } from '@/features/home/finish';
import { dueText } from '@/features/home/limits';
import { setCommitmentDone } from '@/features/us/api';
import { useAction } from '@/lib/data';
import { tick } from '@/lib/haptics';
import type { ChartStyle } from '@/lib/types';
import { space } from '@/theme';
import { useBridges, useCheckIns, useGoals, useHouseholdNotes, useLists, useMoney, useOpenTasks, useSubmissions } from './data';
import { collectPiles, type PileArea, type Waiting } from './piles';

const finish: Record<Exclude<NonNullable<Waiting['tick']>, 'task'>, (id: string) => Promise<unknown>> = {
  reminder: (id) => setReminderDone(id, true), step: (id) => setCommitmentDone(id, true), todo: (id) => setBusinessTaskDone(id, true),
};
const pages: Record<PileArea, Href> = { household: '/household', us: '/us', money: '/money', business: '/business' };

/** The heart of the dashboard: what is waiting in each part of life. The chart speaks for itself, so it has no title. */
export function PileCard({ chart }: { chart: ChartStyle }) {
  const colors = useColors();
  const { me, partner, settings, couple } = useCouple();
  const { accents } = useLook();
  const { act } = useAction();
  const finishTask = useFinishTask();
  const [area, setArea] = useState<PileArea | null>(null);
  const checkIns = useCheckIns().data ?? [];
  const waiting = collectPiles({
    tasks: useOpenTasks().data ?? [], notes: useHouseholdNotes().data ?? [], lists: useLists().data ?? [], goals: useGoals().data ?? [],
    checkIns: partner ? checkIns : [], submissions: useSubmissions().data ?? [], bridges: useBridges().data ?? [],
    money: useMoney().data ?? [], businesses: useMyBusinesses(),
  }, me.id);
  const late = waiting.filter((w) => w.late).length;
  const areas = [
    { key: 'household' as const, label: 'Household', fill: accents.household.wave, faded: accents.household.soft },
    { key: 'us' as const, label: couple ? 'Us' : 'Goals', fill: accents.us.wave, faded: accents.us.soft },
    { key: 'money' as const, label: 'Money', fill: accents.money.wave, faded: accents.money.soft },
    ...(settings.business ? [{ key: 'business' as const, label: 'Business', fill: accents.business.wave, faded: accents.business.soft }] : []),
  ];
  const chosen = areas.find((a) => a.key === area);
  const shown = waiting.filter((w) => w.area === chosen?.key);
  return (
    <Card style={{ padding: space.m }}>
      <Chart style={chart} selected={chosen?.key ?? null} onSelect={(key) => { tick(); setArea(key); }} value={String(waiting.length)} caption="waiting"
        parts={areas.map((a) => ({ key: a.key, label: a.label, value: waiting.filter((w) => w.area === a.key).length, color: a.fill, faded: a.faded }))} />
      <T kind="small" color={late ? colors.danger : undefined} style={{ textAlign: 'center' }}>
        {!waiting.length ? 'Nothing waiting. Enjoy it!' : late ? `${late} of ${waiting.length} ${late === 1 ? 'is' : 'are'} late` : chart === 'ring' || chart === 'rainbow' ? 'Nothing late' : `${waiting.length} waiting, nothing late`}
      </T>
      {chosen ? (
        <View style={{ gap: space.xs }}>
          <Few key={chosen.key} items={shown} max={6}>
            {(w) => (
              <Item key={w.id} title={w.title} detail={w.when ?? (w.due ? dueText(w.due) : w.note)} end={w.urgency ? <View style={{ height: 20, justifyContent: 'center' }}><UrgencyDot value={w.urgency} /></View> : null} onPress={() => router.push(pages[w.area])}
                check={`Finish ${w.title}`} asks={w.tick === 'task'} onCheck={w.tick === 'task' ? () => finishTask(w) : w.tick ? () => act(() => finish[w.tick as keyof typeof finish](w.id)) : undefined} />
            )}
          </Few>
          {shown.length ? null : <T kind="small">Nothing waiting here.</T>}
        </View>
      ) : null}
    </Card>
  );
}
