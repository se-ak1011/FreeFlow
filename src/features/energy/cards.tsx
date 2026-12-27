import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Item } from '@/components/board';
import { Chips, Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Card, Icon, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useFinishTask } from '@/features/home/finish';
import { useAction } from '@/lib/data';
import { addDays, dayLabel, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { EnergyTag } from '@/lib/types';
import { space } from '@/theme';
import { finishTodo, removeTag, saveTag, useSaveDay, useTags, useToday, useWaiting } from './api';
import { activeTag, isLow, leftToday, levels, pick } from './plan';

/** A battery with as many bars as there is energy. */
function Battery({ level, color }: { level: number; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={[styles.battery, { borderColor: color }]}>
        {levels.map((l) => <View key={l.value} style={{ width: 3.5, borderRadius: 1, backgroundColor: l.value <= level ? color : 'transparent' }} />)}
      </View>
      <View style={{ width: 2, height: 6, borderTopRightRadius: 2, borderBottomRightRadius: 2, backgroundColor: color }} />
    </View>
  );
}

const words = ['', 'One thing is enough today:', 'Two things are enough today:', 'Three things make a good day:'];

/** One tap says how much energy there is. The rest follows from it: what is enough for today, and whether your partner should know. */
export function EnergyCard({ home }: { home?: boolean }) {
  const accent = useAccent();
  const { act } = useAction();
  const saveDay = useSaveDay();
  const day = useToday();
  const waiting = useWaiting();
  const finishTask = useFinishTask();
  const [skip, setSkip] = useState(0);
  const level = levels.find((l) => l.value === day?.level);
  const left = day && level ? leftToday(day) : 0;
  const things = pick(waiting, left, skip);
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <T kind="label" style={{ flexGrow: 1 }}>{level ? `${level.label} energy today` : 'How’s your energy?'}</T>
        <View style={{ flexDirection: 'row', gap: 4 }} accessibilityRole="radiogroup" accessibilityLabel="My energy today">
          {levels.map((l) => {
            const on = l === level;
            return (
              <Press key={l.value} accessibilityRole="radio" accessibilityLabel={`${l.label} energy`} accessibilityState={{ checked: on }} aria-checked={on} hitSlop={{ top: 4, bottom: 4 }}
                onPress={() => { tick(); setSkip(0); void saveDay(() => (on ? { level: null, budget: null } : { level: l.value, budget: l.enough })); }} style={[styles.level, on ? accent.solid : { backgroundColor: accent.soft }]}>
                <Battery level={l.value} color={on ? '#FFFFFF' : accent.strong} />
              </Press>
            );
          })}
        </View>
      </View>
      {level ? (
        <>
          <T kind="small">
            {level.value === 1 ? 'Nothing has to happen today. Rest counts.' : !left ? 'That was enough for today. The rest can wait.' : things.length ? words[things.length] : 'Nothing is waiting. Enjoy it.'}
          </T>
          {things.length ? (
            <View>
              {things.map((w) => (
                <Item key={w.id} title={w.title} detail={w.note} check={`Finish ${w.title} today`}
                  asks={w.tick === 'task'} onCheck={async () => { if (await (w.tick === 'task' ? finishTask(w) : act(() => finishTodo(w)))) await saveDay((d) => ({ budget: leftToday(d) - 1 })); }} />
              ))}
            </View>
          ) : null}
          <View style={styles.links}>
            {things.length && waiting.length > things.length ? <Link icon="shuffle" label="Something else" onPress={() => setSkip((skip + things.length) % waiting.length)} /> : null}
            <TellPartner low={isLow(day)} />
            {home && isLow(day) ? <Link icon={day!.quiet ? 'maximize-2' : 'moon'} label={day!.quiet ? 'Show all' : 'Fold the rest'} onPress={() => void saveDay((d) => ({ quiet: !d.quiet }))} /> : null}
          </View>
        </>
      ) : null}
    </Card>
  );
}

function Link({ icon, label, onPress }: { icon: 'shuffle' | 'maximize-2' | 'moon' | 'tag'; label: string; onPress: () => void }) {
  const accent = useAccent();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => { tick(); onPress(); }} style={styles.link}>
      <Icon name={icon} size={14} color={accent.strong} /><T kind="small" size={13} strong color={accent.strong}>{label}</T>
    </Press>
  );
}

const kinds = [{ value: 'low' as const, label: 'Low energy' }, { value: 'flare' as const, label: 'Flare' }];

/** The tag for the partner: only there when someone puts it on. */
function TellPartner({ low }: { low: boolean }) {
  const { me, partner, couple } = useCouple();
  const { act, busy } = useAction();
  const tag = activeTag(useTags().data ?? [], me.id, today());
  const [draft, setDraft] = useState<EnergyTag | null>(null);
  const lengths = [{ value: today(), label: 'Today' }, { value: addDays(today(), 2), label: '3 days' }, { value: addDays(today(), 6), label: 'A week' }];
  if (!partner || !couple || !(low || tag)) return null;
  return (
    <>
      <Link icon="tag" label={tag ? `${partner.display_name} knows${tag.until === today() ? '' : `, until ${dayLabel(tag.until)}`}` : `Tell ${partner.display_name}`}
        onPress={() => setDraft(tag ?? { user_id: me.id, kind: 'low', message: '', until: today() })} />
      {draft ? (
        <Sheet title={`Tell ${partner.display_name}`} onClose={() => setDraft(null)}>
          <Chips options={kinds} value={draft.kind} onChange={(kind) => setDraft({ ...draft, kind })} />
          <Field label="What would help? (optional)" multiline maxLength={300} value={draft.message} onChangeText={(message) => setDraft({ ...draft, message })} placeholder="Could you do dinner and the dishes?" style={{ minHeight: 70 }} />
          <Chips label="How long?" options={lengths.some((l) => l.value === draft.until) ? lengths : [{ value: draft.until, label: `Until ${dayLabel(draft.until)}` }, ...lengths]} value={draft.until} onChange={(until) => setDraft({ ...draft, until })} />
          <Button label={`Show ${partner.display_name}`} busy={busy} onPress={async () => { if (await act(() => saveTag({ ...draft, message: draft.message.trim() }))) { success(); setDraft(null); } }} />
          {tag ? <Button kind="plain" label="Take it off" busy={busy} onPress={async () => { if (await act(() => removeTag(me.id))) setDraft(null); }} /> : null}
          <T kind="small">{partner.display_name} sees only this, never your energy itself.</T>
        </Sheet>
      ) : null}
    </>
  );
}

/** For the partner: how the other one is doing, when they want it known. */
export function PartnerTag() {
  const colors = useColors();
  const accent = useAccent();
  const { couple, partner } = useCouple();
  const tag = activeTag(useTags().data ?? [], partner?.id, today());
  if (!couple || !partner || !tag) return null;
  return (
    <Card tint style={{ padding: space.m }}>
      <View style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
        <Icon name="heart" size={22} color={accent.strong} />
        <View style={{ flex: 1 }}>
          <T kind="label">{partner.display_name} {tag.kind === 'flare' ? 'is having a flare' : 'is low on energy'}</T>
          <T kind="small" color={colors.ink}>{tag.message || 'Things may go slower. Picking up something extra would help.'}</T>
          {tag.until > today() ? <T kind="small">Until {dayLabel(tag.until)}</T> : null}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: space.m, paddingVertical: space.s, gap: 4 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s, rowGap: 4 },
  battery: { flexDirection: 'row', gap: 1.5, height: 15, padding: 1.5, borderWidth: 1.5, borderRadius: 4 },
  level: { width: 42, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.l },
  link: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 34 },
});
