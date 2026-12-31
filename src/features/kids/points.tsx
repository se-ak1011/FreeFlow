import { useState } from 'react';
import { View } from 'react-native';
import { Burst, Press } from '@/components/motion';
import { Icon, T } from '@/components/ui';
import { useAction } from '@/lib/data';
import { success } from '@/lib/haptics';
import type { KidJob, KidWish } from '@/lib/types';
import { askForWish, didJob, useKidBalances, useKidJobs, useKidPoints, useKidWishes } from './api';
import { Pic } from './glyph';
import { faint, Pill } from './honeycomb';
import { useKid, useOne } from './kid';
import { Word } from './letters';
import { useSay } from './sound';
import { symbolOf, wordsOf } from './symbols';
import { w, type Words } from './words';

const spokenPoints = (n: number) => w(`${n} ${n === 1 ? 'star' : 'stars'}`, `${n} ${n === 1 ? 'estrella' : 'estrellas'}`);
export const useBalance = (childId: string) => Math.max(0, useKidBalances().data?.find((b) => b.child_id === childId)?.points ?? 0);

/** Jobs to earn points with, and what they are for. */
export function Points({ childId, onWish }: { childId: string; onWish: () => void }) {
  const { say, tell } = useSay();
  const one = useOne();
  const { colours } = useKid();
  const line = { ...row, backgroundColor: colours.cell };
  const [gold, green, empty] = [colours.c[3], colours.c[0], faint(colours.soft, 0.25)];
  const balance = useBalance(childId);
  const jobs = (useKidJobs().data ?? []).filter((j) => !j.child_id || j.child_id === childId);
  const done = (useKidPoints().data ?? []).filter((p) => p.child_id === childId);
  const wishes = (useKidWishes().data ?? []).filter((x) => x.child_id === childId && !x.got_at);
  const { act, busy } = useAction();
  const [cheer, setCheer] = useState<string | null>(null);
  const midnight = new Date().setHours(0, 0, 0, 0);
  const latest = (job: KidJob) => done.find((p) => p.job_id === job.id && (!job.daily || Date.parse(p.created_at) >= midnight));
  // A job for one time disappears once its points are in.
  const open = jobs.filter((j) => j.daily || !latest(j)?.approved_at);

  const finish = async (job: KidJob) => {
    if (!await act(() => didJob(job.id, childId))) return;
    success();
    setCheer(job.id);
    const { en, es } = spokenPoints(job.points);
    say(w(`Well done! When a grown-up says yes, you get ${en}`, `¡Muy bien! Cuando un mayor diga que sí, tendrás ${es}`));
  };
  const want = async (wish: KidWish) => {
    if (!await act(() => askForWish(wish.id))) return;
    success();
    setCheer(wish.id);
    say(w('You did it! Now ask a grown-up', '¡Lo has conseguido! Ahora pídeselo a un mayor'));
  };

  return (
    <View style={{ gap: 14, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
      <View accessible accessibilityLabel={`You have ${spokenPoints(balance).en}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 14, borderRadius: 28, backgroundColor: colours.cell }}>
        <Pic name="star" size={54} color={gold} /><T strong size={50} color={colours.ink}>{balance}</T>
      </View>

      <View style={{ alignItems: 'flex-start' }}><Word words={w('I can help', 'Puedo ayudar')} size={24} header /></View>
      {open.map((job) => {
        const did = latest(job);
        return (
          <View key={job.id} style={line}>
            {cheer === job.id ? <Burst count={1} colors={[...colours.c]} /> : null}
            {symbolOf(job.picture) ? <Pic name={symbolOf(job.picture)!.glyph} size={44} color={colours.c[2]} /> : null}
            <Press accessibilityRole="button" accessibilityLabel={`Read out: ${job.title}`} onPress={() => tell(join(wordsOf(job), spokenPoints(job.points)))} style={{ flex: 1, minHeight: 60, justifyContent: 'center' }}>
              <Word words={wordsOf(job)} size={18} />
              <T kind="small" size={15}>{did ? did.approved_at ? one('Done for today!', '¡Hecho por hoy!') : one('Waiting for a grown-up', 'Esperando a un mayor') : `+${job.points}`}</T>
            </Press>
            <Press accessibilityRole="button" accessibilityLabel={did ? `${job.title}: done` : `I did it: ${job.title}`} accessibilityState={{ disabled: Boolean(did) }} disabled={busy || Boolean(did)} onPress={() => void finish(job)}
              style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: did?.approved_at ? green : gold, backgroundColor: did?.approved_at ? green : did ? empty : line.backgroundColor }}>
              <Icon name={did && !did.approved_at ? 'clock' : 'check'} size={32} color={did?.approved_at ? colours.cell : gold} />
            </Press>
          </View>
        );
      })}
      {open.length ? null : <T>{one('No jobs right now.', 'Ahora no hay nada que hacer.')}</T>}

      <View style={{ alignItems: 'flex-start', marginTop: 8 }}><Word words={w('I’m saving up for', 'Estoy ahorrando para')} size={24} header /></View>
      {wishes.map((wish) => {
        const left = wish.cost ? Math.max(0, wish.cost - balance) : 0;
        const detail = !wish.cost ? w('A grown-up will choose how many stars', 'Un mayor dirá cuántas estrellas') : wish.asked_at ? w('Waiting for a grown-up', 'Esperando a un mayor') : left ? w(`${spokenPoints(left).en} to go`, `Te faltan ${spokenPoints(left).es}`) : w('You have enough!', '¡Ya tienes bastantes!');
        return (
          <View key={wish.id} style={[line, { flexDirection: 'column', alignItems: 'stretch', gap: 8 }]}>
            {cheer === wish.id ? <Burst count={1} colors={[...colours.c]} /> : null}
            <Press accessibilityRole="button" accessibilityLabel={`Read out: ${wish.title}`} onPress={() => tell(join(wordsOf(wish), detail))}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {symbolOf(wish.picture) ? <Pic name={symbolOf(wish.picture)!.glyph} size={36} color={colours.c[2]} /> : null}
                <View style={{ flex: 1 }}><Word words={wordsOf(wish)} size={18} /></View>
                {wish.cost ? <><Pic name="star" size={20} color={gold} /><T strong size={18}>{wish.cost}</T></> : null}
              </View>
              {wish.cost ? <View style={{ height: 18, borderRadius: 9, marginVertical: 8, backgroundColor: empty, overflow: 'hidden' }}><View style={{ height: 18, borderRadius: 9, width: `${Math.min(100, (balance / wish.cost) * 100)}%`, backgroundColor: left ? gold : green }} /></View> : null}
              <T kind="small" size={15}>{one(detail.en, detail.es)}</T>
            </Press>
            {wish.cost && !left && !wish.asked_at ? <Pill words={w('I’d like it now', 'Lo quiero ya')} glyph="wish" on disabled={busy} onPress={() => void want(wish)} /> : null}
          </View>
        );
      })}
      <View style={{ alignItems: 'center' }}><Pill words={w('I wish for…', 'Me gustaría…')} glyph="plus" colour={1} onPress={onWish} /></View>
    </View>
  );
}
const join = (a: Words, b: Words) => w(`${a.en}. ${b.en}`, `${a.es}. ${b.es}`);
const row = { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 24 } as const;
