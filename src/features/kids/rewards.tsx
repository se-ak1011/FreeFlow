import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field, Group, Segments, Sheet } from '@/components/forms';
import { Button, Card, Empty, Icon, List, Row, T, useAccent } from '@/components/ui';
import { Asked } from '@/features/day/asked';
import { useDay } from '@/features/day/use-day';
import { useAction } from '@/lib/data';
import { stampLabel, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import type { Child, KidJob, KidWish } from '@/lib/types';
import { radius, space } from '@/theme';
import { approve, deleteJob, deleteKidWish, giveWish, notNow, refuse, saveJob, saveKidWish, useKidBalances, useKidJobs, useKidsWaiting, useKidWishes } from './api';
import { SymbolPicker } from './symbol-picker';
import { helping } from './symbols';

const pointsLabel = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;
/** A whole number of points, or null. */
const parsePoints = (text: string, most: number) => (/^\d{1,6}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= most ? Number(text) : null);

/** What the kids are waiting for, at the top while there is something. */
export function Waiting({ items }: { items: Child[] }) {
  const { jobs, prices, wanted, asked, count } = useKidsWaiting();
  const day = useDay(today());
  const { act, busy } = useAction();
  const [pricing, setPricing] = useState<KidWish | null>(null);
  const nameOf = (id: string) => items.find((c) => c.id === id)?.name ?? '';
  const line = (key: string, title: string, detail: string, yes: [string, () => void], no?: [string, () => void]) => (
    <View key={key} style={{ gap: space.s }}>
      <View><T kind="label">{title}</T><T kind="small">{detail}</T></View>
      <View style={{ flexDirection: 'row', gap: space.s }}>
        <Button small label={yes[0]} disabled={busy} onPress={yes[1]} />
        {no ? <Button small kind="soft" label={no[0]} disabled={busy} onPress={no[1]} /> : null}
      </View>
    </View>
  );
  if (!count && !pricing) return null;
  return (
    <Card style={{ gap: space.l }}>
      <T kind="heading">Waiting for you</T>
      {asked.map((w) => <Asked key={w.id} want={w} items={items} slots={day.slots} after={day.minute ?? 0} />)}
      {wanted.map((w) => line(w.id, `${nameOf(w.child_id)} would like: ${w.title}`, `Has the ${pointsLabel(w.cost!)} for it`, ['Hand it over', () => void act(() => giveWish(w.id))], ['Not now', () => void act(() => notNow(w.id))]))}
      {jobs.map((j) => line(j.id, `${nameOf(j.child_id)} did: ${j.title}`, `${pointsLabel(j.points)}, ${stampLabel(j.created_at)}`, ['Yes, give points', () => void act(() => approve(j.id))], ['Not yet', () => void act(() => refuse(j.id))]))}
      {prices.map((w) => line(w.id, `${nameOf(w.child_id)} wishes for: ${w.title}`, 'How many points should it take?', ['Choose the points', () => setPricing(w)]))}
      {pricing ? <WishSheet start={pricing} onClose={() => setPricing(null)} /> : null}
    </Card>
  );
}

/** One child's points and what they are saving up for. */
export function ChildPoints({ child, relationshipId }: { child: Child; relationshipId: string }) {
  const accent = useAccent();
  const points = useKidBalances().data?.find((b) => b.child_id === child.id)?.points ?? 0;
  const wishes = (useKidWishes().data ?? []).filter((w) => w.child_id === child.id && !w.got_at);
  const [editing, setEditing] = useState<{ id?: string; title: string; cost: number | null; child_id: string } | null>(null);
  return (
    <View style={{ gap: space.s, padding: space.m, borderRadius: radius.m, backgroundColor: accent.soft }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <Icon name="award" size={22} color={accent.strong} />
        <T kind="heading" size={20} accessibilityRole="text" style={{ flex: 1 }}>{pointsLabel(points)}</T>
        <Button small kind="plain" icon="plus" label="Add a wish" onPress={() => setEditing({ title: '', cost: null, child_id: child.id })} />
      </View>
      {wishes.map((w) => <Row key={w.id} title={w.title} detail={w.cost ? `${Math.max(0, Math.min(points, w.cost))} of ${pointsLabel(w.cost)}` : 'No points chosen yet'} onPress={() => setEditing(w)} />)}
      {editing ? <WishSheet start={editing} relationshipId={relationshipId} onClose={() => setEditing(null)} /> : null}
    </View>
  );
}

function WishSheet({ start, relationshipId = '', onClose }: { start: { id?: string; title: string; cost: number | null; child_id: string }; relationshipId?: string; onClose: () => void }) {
  const [title, setTitle] = useState(start.title);
  const [text, setText] = useState(start.cost ? String(start.cost) : '');
  const { act, busy } = useAction();
  const cost = parsePoints(text, 100000);
  const finish = async (change: () => Promise<unknown>) => { if (await act(change)) onClose(); };
  return (
    <Sheet title={start.id ? 'Their wish' : 'Add a wish'} onClose={onClose}>
      <Field label="What is it?" placeholder="A new book, a trip to the zoo" value={title} onChangeText={setTitle} maxLength={80} autoFocus={!start.id} />
      <Field label="How many points does it cost?" value={text} onChangeText={setText} keyboardType="number-pad" inputMode="numeric" maxLength={6} />
      <Button label="Save" busy={busy} disabled={!title.trim() || !cost} onPress={() => void finish(() => saveKidWish(relationshipId, { id: start.id, child_id: start.child_id, title: title.trim(), cost: cost! }))} />
      {start.id ? <Button kind="danger" label="Remove" onPress={() => confirm('Remove this wish?', 'The points stay.', 'Remove', () => void finish(() => deleteKidWish(start.id!)))} /> : null}
    </Sheet>
  );
}

type JobDraft = Omit<KidJob, 'id' | 'points'> & { id?: string; points: string };

/** Help around the house, and what it earns. */
export function Jobs({ items, relationshipId }: { items: Child[]; relationshipId: string }) {
  const jobs = useKidJobs().data ?? [];
  const [job, setJob] = useState<JobDraft | null>(null);
  const { act, busy } = useAction();
  const finish = async (change: () => Promise<unknown>) => { if (await act(change)) setJob(null); };
  const points = job ? parsePoints(job.points, 1000) : null;
  return (
    <Group title="Helping at home" note="The kids tap what they did, and the points count once one of you says yes.">
      {jobs.length ? (
        <List>{jobs.map((j) => <Row key={j.id} icon="star" title={j.title} detail={`${pointsLabel(j.points)}, ${j.daily ? 'every day' : 'one time'}${items.length > 1 ? `, ${items.find((c) => c.id === j.child_id)?.name ?? 'all the kids'}` : ''}`} onPress={() => setJob({ ...j, points: String(j.points) })} />)}</List>
      ) : <Empty text="No jobs yet." />}
      <Button kind="soft" icon="plus" label="Add a job" onPress={() => setJob({ title: '', points: '5', daily: true, child_id: null, picture: null })} />
      {job ? (
        <Sheet title={job.id ? 'Job' : 'Add a job'} onClose={() => setJob(null)}>
          <Field label="What can they do?" placeholder="Lay the table, tidy the toys" value={job.title} onChangeText={(title) => setJob({ ...job, title })} maxLength={80} autoFocus={!job.id} />
          <SymbolPicker label="Picture, for who can’t read yet" options={helping} value={job.picture} onChange={(picture) => setJob({ ...job, picture, title: job.title.trim() || (helping.find((h) => h.id === picture)?.label ?? '') })} />
          <Field label="Points" value={job.points} onChangeText={(text) => setJob({ ...job, points: text })} keyboardType="number-pad" inputMode="numeric" maxLength={4} />
          <Segments label="How often?" options={[{ value: true, label: 'Every day' }, { value: false, label: 'One time' }]} value={job.daily} onChange={(daily) => setJob({ ...job, daily })} />
          {items.length > 1 ? <Chips label="For whom?" options={[{ value: null as string | null, label: 'All the kids' }, ...items.map((c) => ({ value: c.id as string | null, label: c.name }))]} value={job.child_id} onChange={(child_id) => setJob({ ...job, child_id })} /> : null}
          <Button label="Save" busy={busy} disabled={!job.title.trim() || !points} onPress={() => void finish(() => saveJob(relationshipId, { id: job.id, title: job.title.trim(), points: points!, daily: job.daily, child_id: job.child_id, picture: job.picture }))} />
          {job.id ? <Button kind="danger" label="Remove" onPress={() => confirm('Remove this job?', 'Points already earned stay.', 'Remove', () => void finish(() => deleteJob(job.id!)))} /> : null}
        </Sheet>
      ) : null}
    </Group>
  );
}
