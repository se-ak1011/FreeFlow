import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, T } from '@/components/ui';
import { askToDo, neverMind, useWants } from '@/features/day/api';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { Age } from './ages';
import { deleteKidWish, saveKidWish, useKidWishes } from './api';
import { useSay } from './sound';
import { doing, symbolOf, things } from './symbols';

type Side = 'today' | 'wishes';
interface Asked { id: string; title: string; picture: string | null; state: 'waiting' | 'yes' | 'no'; at?: string | null; /** Nobody answered yet, so it can still be taken back. */ open: boolean }

const states = { waiting: { icon: 'clock', words: 'Waiting for a grown-up', color: '#6B5A2E' }, yes: { icon: 'check', words: 'Yes!', color: '#2E6B40' }, no: { icon: 'moon', words: 'Another day', color: '#5E5878' } } as const;

/** Choosing with pictures what to do today, and what to wish for. A grown-up answers. */
export function Wants({ childId, relationshipId, age, side, onSide }: { childId: string; relationshipId: string; age: Age; side: Side; onSide: (side: Side) => void }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const { say } = useSay();
  const { act, busy } = useAction();
  const [typing, setTyping] = useState<string | null>(null);
  const wants = (useWants().data ?? []).filter((w) => w.child_id === childId && w.day === today());
  const wishes = (useKidWishes().data ?? []).filter((w) => w.child_id === childId && !w.got_at);
  const isToday = side === 'today';
  const asked: Asked[] = isToday
    ? wants.map((w) => ({ id: w.id, title: w.title, picture: w.picture, state: w.answer ?? 'waiting', at: w.at, open: !w.answer }))
    : wishes.map((w) => ({ id: w.id, title: w.title, picture: w.picture, state: w.cost ? 'yes' : 'waiting', open: !w.cost }));
  const ask = async (title: string, picture: string | null) => {
    if (!await act(() => (isToday ? askToDo(relationshipId, { child_id: childId, title, picture, day: today() }) : saveKidWish(relationshipId, { child_id: childId, title, picture })))) return false;
    success();
    say(`${title}. A grown-up will answer`);
    return true;
  };
  const takeBack = (a: Asked) => { tick(); void act(() => (isToday ? neverMind(a.id) : deleteKidWish(a.id))); };
  const across = width > 700 ? 5 : 3;
  const size = (Math.min(width, 900) - 32 - (across - 1) * 12) / across;

  return (
    <View style={{ gap: 16 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel="What to choose" style={{ flexDirection: 'row', gap: 12 }}>
        {([['today', '☀️', 'Today'], ['wishes', '🎁', 'My wishes']] as const).map(([value, face, label]) => {
          const on = value === side;
          return (
            <Press key={value} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); say(label); onSide(value); }}
              style={{ flex: 1, minHeight: 84, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.surface : 'transparent', borderWidth: 3, borderColor: on ? '#6B5A9E' : colors.surface }}>
              <T size={36} aria-hidden style={{ lineHeight: 46 }}>{face}</T><T strong size={15}>{label}</T>
            </Press>
          );
        })}
      </View>
      {asked.length ? (
        <View style={{ gap: 10 }}>
          {asked.map((a) => {
            const { icon, words, color } = states[a.state];
            const text = !isToday && a.state === 'yes' ? 'You’re saving up for it' : a.at ? `${words} ${age === 'little' ? '' : `At ${a.at.slice(0, 5)}`}`.trim() : words;
            return (
              <View key={a.id} accessible={!a.open} accessibilityLabel={`${a.title}: ${text}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 24, backgroundColor: colors.surface }}>
                <T size={38} aria-hidden style={{ lineHeight: 50 }}>{symbolOf(a.picture)?.face ?? '⭐'}</T>
                <View style={{ flex: 1 }}><T strong size={18}>{a.title}</T><T kind="small" size={14}>{text}</T></View>
                <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color }}><Icon name={icon} size={22} color="#FFFFFF" /></View>
                {a.open ? <Press accessibilityRole="button" accessibilityLabel={`Take back: ${a.title}`} disabled={busy} onPress={() => takeBack(a)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={24} color={colors.muted} /></Press> : null}
              </View>
            );
          })}
        </View>
      ) : null}
      {age === 'little' ? null : <Button icon="edit-3" kind="soft" label="Write something else" onPress={() => { tick(); setTyping(''); }} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {(isToday ? doing : things).map((s) => {
          const chosen = asked.some((a) => a.picture === s.id);
          return (
            <Press key={s.id} accessibilityRole="button" accessibilityLabel={s.label} accessibilityState={{ disabled: chosen }} disabled={busy || chosen} onPress={() => void ask(s.label, s.id)}
              style={{ width: size, minHeight: size, paddingVertical: 8, borderRadius: 26, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: colors.surface, opacity: chosen ? 0.45 : 1 }}>
              <T size={age === 'little' ? 54 : 44} aria-hidden style={{ lineHeight: age === 'little' ? 70 : 58 }}>{s.face}</T>
              <T kind="small" size={age === 'little' ? 12.5 : 14.5} color={colors.ink} style={{ textAlign: 'center' }}>{s.label}</T>
            </Press>
          );
        })}
      </View>
      {typing === null ? null : (
        <Sheet title={isToday ? 'Today I’d like to…' : 'I wish for…'} onClose={() => setTyping(null)}>
          <Field label={isToday ? 'What would you like to do?' : 'What would you like?'} value={typing} onChangeText={setTyping} maxLength={80} autoFocus />
          <Button label="Ask" busy={busy} disabled={!typing.trim()} onPress={async () => { if (await ask(typing.trim(), null)) setTyping(null); }} />
        </Sheet>
      )}
    </View>
  );
}
