import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Few, Hint, Item, QuickAdd } from '@/components/board';
import { Chips, Field, Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Card, Icon, IconButton, List, Row, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { addDays, dayLabel, fromDay, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { EnergyTag, PlanItem } from '@/lib/types';
import { colors, radius, space } from '@/theme';
import { addToPlan, daysShown, removeFromPlan, removeTag, saveTag, setEffort, setPlanDone, useDays, usePlan, useSaveDay, useTags, useWaiting } from './api';
import { activeTag, effortOf, efforts, everyday, isDone, isLow, levels, pickOne, symptoms, total } from './plan';

export const useToday = () => useDays().data?.find((d) => d.day === today());

/** A battery with as many bars as there is energy. */
function Battery({ level, color, empty }: { level: number; color: string; empty: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={[styles.battery, { borderColor: color }]}>
        {levels.map((l) => <View key={l.value} style={{ width: 5, borderRadius: 1.5, backgroundColor: l.value <= level ? color : empty }} />)}
      </View>
      <View style={{ width: 3, height: 8, borderTopRightRadius: 2, borderBottomRightRadius: 2, backgroundColor: color }} />
    </View>
  );
}

const Dots = ({ count, color }: { count: number; color: string }) => (
  <View style={{ flexDirection: 'row', gap: 3, paddingTop: 5 }}>{Array.from({ length: count }, (_, i) => <View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />)}</View>
);

/** How much energy there is, and a plan that fits in it. */
export function TodayCard() {
  const accent = useAccent();
  const { me, partnerName } = useCouple();
  const { act, busy } = useAction();
  const saveDay = useSaveDay();
  const day = useToday();
  const plan = usePlan().data ?? [];
  const tag = activeTag(useTags().data ?? [], me.id, today());
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<PlanItem | null>(null);
  const items = plan.filter((p) => p.day === today()).reverse();
  const waiting = useWaiting(items);
  const budget = day?.budget ?? 0;
  const planned = total(items);
  const spent = total(items.filter(isDone));
  const room = budget - planned;
  const next = pickOne(waiting, plan, room);

  return (
    <Card style={{ padding: space.m }}>
      <T kind="heading">{day?.level ? 'My energy today' : 'How much energy today?'}</T>
      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel="My energy today">
        {levels.map((l) => {
          const on = day?.level === l.value;
          return (
            <Press key={l.value} accessibilityRole="radio" accessibilityLabel={`${l.label} energy`} accessibilityState={{ checked: on }} aria-checked={on}
              onPress={() => { tick(); void saveDay(() => ({ level: l.value, budget: l.budget })); }} style={[styles.level, { backgroundColor: on ? accent.strong : accent.soft }]}>
              <Battery level={l.value} color={on ? '#FFFFFF' : accent.strong} empty="transparent" />
              <T kind="label" size={13} color={on ? '#FFFFFF' : colors.ink}>{l.label}</T>
            </Press>
          );
        })}
      </View>
      {day?.level ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={styles.meter} accessible accessibilityLabel={`${planned} of ${budget} planned, ${spent} used`}>
              {Array.from({ length: Math.max(budget, planned) }, (_, i) => (
                <View key={i} style={[styles.point, { borderColor: accent.strong }, i >= budget && { borderStyle: 'dashed' },
                  { backgroundColor: i < spent ? accent.strong : i < planned ? accent.wave : colors.surface }]} />
              ))}
            </View>
            <IconButton name="minus" label="Less fits today" onPress={() => { tick(); void saveDay((d) => ({ budget: Math.max(0, d.budget! - 1) })); }} />
            <IconButton name="plus" label="More fits today" onPress={() => { tick(); void saveDay((d) => ({ budget: Math.min(20, d.budget! + 1) })); }} />
          </View>
          <T kind="small">
            {!items.length ? 'Each dot is a bit of energy. Add only what matters, rest counts too.'
              : room < 0 ? 'This is more than today holds. What could wait?'
              : room === 0 ? 'Today is full. Everything else can wait.' : `${planned} of ${budget} planned.`}
          </T>
          {items.map((i) => (
            <Item key={i.id} title={i.title} done={isDone(i)} check={`${isDone(i) ? 'Reopen' : 'Finish'} ${i.title} today`} onCheck={() => act(() => setPlanDone(i, !isDone(i)))}
              onPress={() => setEditing(i)} end={<Dots count={i.effort} color={accent.wave} />} />
          ))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            <Button small kind="soft" icon="plus" label="Add to today" onPress={() => setAdding(true)} />
            {next ? <Button small kind="soft" icon="shuffle" label="Pick one for me" busy={busy} onPress={() => void act(() => addToPlan(next.title, effortOf(next.title, plan), next))} /> : null}
          </View>
        </>
      ) : null}
      {tag ? <T kind="small">{partnerName} can see your {tag.kind === 'flare' ? 'flare' : 'low energy'} tag, {tag.until === today() ? 'just today' : `until ${dayLabel(tag.until)}`}.</T> : null}
      {adding ? <AddSheet plan={plan} planned={items} onClose={() => setAdding(false)} /> : null}
      {editing ? (
        <Sheet title={editing.title} onClose={() => setEditing(null)}>
          <Chips label="How much does it take?" options={efforts} value={editing.effort}
            onChange={async (effort) => { if (await act(() => setEffort(editing.id, effort))) setEditing(null); }} />
          <Button kind="soft" label="Not today after all" icon="moon" busy={busy} onPress={async () => { if (await act(() => removeFromPlan(editing.id))) setEditing(null); }} />
          <T kind="small">It stays on its own list.</T>
        </Sheet>
      ) : null}
    </Card>
  );
}

function AddSheet({ plan, planned, onClose }: { plan: PlanItem[]; planned: PlanItem[]; onClose: () => void }) {
  const accent = useAccent();
  const { act } = useAction();
  const [effort, setChosen] = useState(0);
  const waiting = useWaiting(planned);
  const cost = (title: string) => effort || effortOf(title, plan);
  const groups = [{ title: 'For your business', list: waiting.filter((w) => w.area === 'business') }, { title: 'At home', list: waiting.filter((w) => w.area !== 'business') }];
  return (
    <Sheet title="Add to today" onClose={onClose}>
      <Chips label="How much does it take?" options={[{ value: 0, label: 'Like last time' }, ...efforts]} value={effort} onChange={setChosen} />
      <QuickAdd label="Something else" onAdd={(title) => act(() => addToPlan(title, cost(title)))} />
      <View style={styles.wrap}>
        {everyday.filter((e) => !planned.some((p) => p.title === e)).map((e) => (
          <Press key={e} accessibilityRole="button" accessibilityLabel={`Add ${e}`} onPress={() => { tick(); void act(() => addToPlan(e, cost(e))); }} style={[styles.chip, { backgroundColor: accent.soft }]}>
            <Icon name="plus" size={14} color={accent.strong} /><T kind="small" color={colors.ink}>{e}</T>
          </Press>
        ))}
      </View>
      {groups.map((g) => (g.list.length ? (
        <View key={g.title} style={{ gap: space.s }}>
          <T kind="label">{g.title}</T>
          <List>
            <Few items={g.list} max={5}>
              {(w) => <Row key={w.id} title={w.title} detail={w.note ?? (w.due ? dayLabel(w.due) : undefined)} onPress={() => { tick(); void act(() => addToPlan(w.title, cost(w.title), w)); }}
                right={<Icon name="plus-circle" size={20} color={accent.strong} />} />}
            </Few>
          </List>
        </View>
      ) : null))}
      <Button label="Done" onPress={onClose} />
    </Sheet>
  );
}

/** What the body and mind are up to today. */
export function SymptomsCard() {
  const accent = useAccent();
  const saveDay = useSaveDay();
  const mine = useToday()?.symptoms ?? [];
  return (
    <Card>
      <T kind="heading">What’s going on?</T>
      <View style={styles.wrap}>
        {symptoms.map((s) => {
          const on = mine.includes(s);
          return (
            <Press key={s} accessibilityRole="checkbox" accessibilityLabel={s} accessibilityState={{ checked: on }} aria-checked={on}
              onPress={() => { tick(); void saveDay((d) => ({ symptoms: d.symptoms.includes(s) ? d.symptoms.filter((m) => m !== s) : [...d.symptoms, s] })); }}
              style={[styles.chip, { backgroundColor: on ? accent.strong : accent.soft }]}>
              <T kind="small" color={on ? '#FFFFFF' : colors.ink}>{s}</T>
            </Press>
          );
        })}
      </View>
      <Hint>Tap what fits. Only you see this.</Hint>
    </Card>
  );
}

const kinds = [{ value: 'low' as const, label: 'Low energy' }, { value: 'flare' as const, label: 'Flare' }];

/** The tag for the partner: only there when someone puts it on. */
export function TagCard() {
  const { me, partner } = useCouple();
  const { act, busy } = useAction();
  const tag = activeTag(useTags().data ?? [], me.id, today());
  const [draft, setDraft] = useState<EnergyTag | null>(null);
  const start = () => setDraft(tag ?? { user_id: me.id, kind: 'low', message: '', until: today() });
  const lengths = [{ value: today(), label: 'Today' }, { value: addDays(today(), 2), label: '3 days' }, { value: addDays(today(), 6), label: 'A week' }];
  return (
    <Card>
      <T kind="heading">{partner ? `Let ${partner.display_name} know` : 'Let your partner know'}</T>
      {!partner ? <T kind="small">Once your partner has joined, you can put on a tag here on days when you need to go slow.</T> : (
        <>
          <T kind="small">
            {tag ? `${partner.display_name} sees “${kinds.find((k) => k.value === tag.kind)!.label}”${tag.message ? ' and your message' : ''}, ${tag.until === today() ? 'just today' : `until ${dayLabel(tag.until)}`}.`
              : `Nothing is shared until you put on a tag. ${partner.display_name} then sees the tag and your message, never your energy, plan or symptoms.`}
          </T>
          {tag?.message ? <T>“{tag.message}”</T> : null}
          <Button kind="soft" icon="tag" label={tag ? 'Change the tag' : 'Put on a tag'} onPress={start} />
          {tag ? <Button kind="plain" label="Take it off" busy={busy} onPress={() => void act(() => removeTag(me.id))} /> : null}
        </>
      )}
      {draft && partner ? (
        <Sheet title={`Let ${partner.display_name} know`} onClose={() => setDraft(null)}>
          <Chips label="How is it?" options={kinds} value={draft.kind} onChange={(kind) => setDraft({ ...draft, kind })} />
          <Field label="What would help? (optional)" multiline maxLength={300} value={draft.message} onChangeText={(message) => setDraft({ ...draft, message })} placeholder="Could you do dinner and the dishes?" style={{ minHeight: 70 }} />
          <Chips label="How long?" options={lengths.some((l) => l.value === draft.until) ? lengths : [{ value: draft.until, label: `Until ${dayLabel(draft.until)}` }, ...lengths]} value={draft.until} onChange={(until) => setDraft({ ...draft, until })} />
          <Button label={`Show ${partner.display_name}`} busy={busy} onPress={async () => { if (await act(() => saveTag({ ...draft, message: draft.message.trim() }))) { success(); setDraft(null); } }} />
        </Sheet>
      ) : null}
    </Card>
  );
}

/** For the partner: how the other one is doing, when they want it known. */
export function PartnerTag() {
  const accent = useAccent();
  const { partner } = useCouple();
  const tag = activeTag(useTags().data ?? [], partner?.id, today());
  if (!partner || !tag) return null;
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

/** On a day with little energy, Home folds up and says that this is fine. */
export function QuietNote() {
  const saveDay = useSaveDay();
  const day = useToday();
  if (!day || !isLow(day)) return null;
  const change = () => void saveDay((d) => ({ quiet: !d.quiet }));
  if (!day.quiet) return <Button small kind="plain" icon="moon" label="Make Home quiet" onPress={change} />;
  return (
    <Card tint style={{ padding: space.m }}>
      <T kind="label">A quiet Home for a slow day</T>
      <T kind="small" color={colors.ink}>The rest is folded up. Tap a card if you want it.</T>
      <Button small kind="plain" label="Show everything" onPress={change} />
    </Card>
  );
}

/** The last two weeks at a glance. */
export function DaysCard() {
  const accent = useAccent();
  const days = useDays().data ?? [];
  const shown = Array.from({ length: daysShown }, (_, i) => addDays(today(), i + 1 - daysShown)).map((day) => ({ day, entry: days.find((d) => d.day === day) }));
  const counts = symptoms.map((s) => ({ s, count: days.filter((d) => d.symptoms.includes(s)).length })).filter((c) => c.count).sort((a, b) => b.count - a.count).slice(0, 3);
  return (
    <Card>
      <T kind="heading">Last two weeks</T>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
        {shown.map(({ day, entry }) => {
          const level = levels.find((l) => l.value === entry?.level);
          return (
            <View key={day} accessible accessibilityLabel={`${dayLabel(day)}: ${level ? `${level.label} energy` : 'nothing noted'}`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ width: '100%', maxWidth: 18, height: level ? level.value * 17 : 3, borderRadius: level ? 4 : 1, backgroundColor: level ? (level.value <= 2 ? accent.wave : accent.strong) : colors.line }} />
              <T kind="small" size={11} allowFontScaling={false}>{fromDay(day).toLocaleDateString('en-GB', { weekday: 'narrow' })}</T>
            </View>
          );
        })}
      </View>
      <T kind="small">{counts.length ? `Most often: ${counts.map((c) => `${c.s.toLowerCase()} (${c.count} ${c.count === 1 ? 'day' : 'days'})`).join(', ')}.` : 'The higher the bar, the more energy you had. Gaps are fine.'}</T>
    </Card>
  );
}

const styles = StyleSheet.create({
  battery: { flexDirection: 'row', gap: 2, height: 20, padding: 2, borderWidth: 2, borderRadius: 5 },
  level: { flex: 1, minHeight: 66, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.s },
  meter: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  point: { width: 18, height: 18, borderRadius: 9, borderWidth: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 40, paddingHorizontal: space.m, borderRadius: radius.pill },
});
