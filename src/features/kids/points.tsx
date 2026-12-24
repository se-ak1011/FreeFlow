import { useState } from 'react';
import { View } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { Burst, Press } from '@/components/motion';
import { Button, Icon, T } from '@/components/ui';
import { useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import type { KidJob, KidWish } from '@/lib/types';
import { askForWish, didJob, saveKidWish, useKidBalances, useKidJobs, useKidPoints, useKidWishes } from './api';
import { Letters } from './letters';
import { Tile } from './parts';

const purple = '#6B3FC0';
const party = ['#F2913D', '#5BB974', '#4778E6', '#9B6BE8', '#F7D046'];
const spokenPoints = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;
const useBalance = (childId: string) => Math.max(0, useKidBalances().data?.find((b) => b.child_id === childId)?.points ?? 0);

/** On the start page: how many points there are, across the whole width. */
export function PointsTile({ childId, onPress }: { childId: string; onPress: () => void }) {
  const points = useBalance(childId);
  return (
    <Tile label={`My points: ${points}`} color="#E6DAFF" width="100%" height={104} onPress={onPress}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Icon name="star" size={46} color={purple} />
        <T kind="title" size={40}>{points}</T>
        <View style={{ flexShrink: 1 }}><Letters size={20} fit>My points</Letters></View>
      </View>
    </Tile>
  );
}

/** Jobs to earn points with, and what they are for. */
export function Points({ childId, relationshipId, say }: { childId: string; relationshipId: string; say: (text: string) => void }) {
  const balance = useBalance(childId);
  const jobs = (useKidJobs().data ?? []).filter((j) => !j.child_id || j.child_id === childId);
  const done = (useKidPoints().data ?? []).filter((p) => p.child_id === childId);
  const wishes = (useKidWishes().data ?? []).filter((w) => w.child_id === childId && !w.got_at);
  const { act, busy } = useAction();
  const [cheer, setCheer] = useState<string | null>(null);
  const [wishing, setWishing] = useState<string | null>(null);
  const midnight = new Date().setHours(0, 0, 0, 0);
  const latest = (job: KidJob) => done.find((p) => p.job_id === job.id && (!job.daily || Date.parse(p.created_at) >= midnight));
  // A job for one time disappears once its points are in.
  const open = jobs.filter((j) => j.daily || !latest(j)?.approved_at);

  const finish = async (job: KidJob) => {
    if (!await act(() => didJob(job.id, childId))) return;
    success();
    setCheer(job.id);
    say(`Well done! When a grown-up says yes, you get ${spokenPoints(job.points)}`);
  };
  const want = async (wish: KidWish) => {
    if (!await act(() => askForWish(wish.id))) return;
    success();
    setCheer(wish.id);
    say('You did it! Now ask a grown-up');
  };
  const add = async () => {
    if (await act(() => saveKidWish(relationshipId, { child_id: childId, title: wishing!.trim() }))) { setWishing(null); say('A grown-up will tell you how many points it takes'); }
  };

  return (
    <View style={{ gap: 14 }}>
      <View accessible accessibilityLabel={`You have ${spokenPoints(balance)}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 14, borderRadius: 28, backgroundColor: '#E6DAFF' }}>
        <Icon name="star" size={52} color={purple} /><T kind="title" size={52}>{balance}</T>
      </View>

      <View style={{ alignItems: 'flex-start' }}><Letters header>I can help</Letters></View>
      {open.map((job) => {
        const did = latest(job);
        return (
          <View key={job.id} style={line}>
            {cheer === job.id ? <Burst count={1} colors={party} /> : null}
            <Press accessibilityRole="button" accessibilityLabel={`Read out: ${job.title}`} onPress={() => say(`${job.title}. ${spokenPoints(job.points)}`)} style={{ flex: 1, minHeight: 60, justifyContent: 'center' }}>
              <T strong size={18}>{job.title}</T>
              <T kind="small" size={15}>{did ? did.approved_at ? 'Done for today!' : 'Waiting for a grown-up' : `+${job.points}`}</T>
            </Press>
            <Press accessibilityRole="button" accessibilityLabel={did ? `${job.title}: done` : `I did it: ${job.title}`} accessibilityState={{ disabled: Boolean(did) }} disabled={busy || Boolean(did)} onPress={() => void finish(job)}
              style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: did?.approved_at ? '#2E7D46' : purple, backgroundColor: did?.approved_at ? '#2E7D46' : did ? '#E6DAFF' : '#FFFFFF' }}>
              <Icon name={did && !did.approved_at ? 'clock' : 'check'} size={32} color={did?.approved_at ? '#FFFFFF' : purple} />
            </Press>
          </View>
        );
      })}
      {open.length ? null : <T>No jobs right now.</T>}

      <View style={{ alignItems: 'flex-start', marginTop: 8 }}><Letters header>I’m saving up for</Letters></View>
      {wishes.map((w) => {
        const left = w.cost ? Math.max(0, w.cost - balance) : 0;
        const detail = !w.cost ? 'A grown-up will choose the points' : w.asked_at ? 'Waiting for a grown-up' : left ? `${spokenPoints(left)} to go` : 'You have enough!';
        return (
          <View key={w.id} style={[line, { flexDirection: 'column', alignItems: 'stretch', gap: 8 }]}>
            {cheer === w.id ? <Burst count={1} colors={party} /> : null}
            <Press accessibilityRole="button" accessibilityLabel={`Read out: ${w.title}`} onPress={() => say(`${w.title}. ${w.cost ? `It costs ${spokenPoints(w.cost)}. ` : ''}${detail}`)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <T strong size={18} style={{ flex: 1 }}>{w.title}</T>
                {w.cost ? <><Icon name="star" size={18} color={purple} /><T strong size={18}>{w.cost}</T></> : null}
              </View>
              {w.cost ? <View style={{ height: 18, borderRadius: 9, marginVertical: 8, backgroundColor: '#E6DAFF', overflow: 'hidden' }}><View style={{ height: 18, borderRadius: 9, width: `${Math.min(100, (balance / w.cost) * 100)}%`, backgroundColor: left ? '#9B6BE8' : '#2E7D46' }} /></View> : null}
              <T kind="small" size={15}>{detail}</T>
            </Press>
            {w.cost && !left && !w.asked_at ? <Button icon="gift" label="I’d like it now" busy={busy} onPress={() => void want(w)} /> : null}
          </View>
        );
      })}
      <Button kind={wishes.length ? 'soft' : 'solid'} icon="plus" label="I wish for…" onPress={() => { tick(); setWishing(''); }} />
      {wishing === null ? null : (
        <Sheet title="I wish for…" onClose={() => setWishing(null)}>
          <Field label="What would you like?" value={wishing} onChangeText={setWishing} maxLength={80} autoFocus />
          <Button label="Add" busy={busy} disabled={!wishing.trim()} onPress={() => void add()} />
        </Sheet>
      )}
    </View>
  );
}
const line = { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 24, backgroundColor: '#FFFFFF' } as const;
