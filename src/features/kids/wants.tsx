import { useState } from 'react';
import { View } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, T } from '@/components/ui';
import { askToDo, neverMind, useWants } from '@/features/day/api';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { Age } from './ages';
import { deleteKidWish, saveKidWish, useKidWishes } from './api';
import { longRows } from './comb';
import { Pic } from './glyph';
import { Honeycomb, Pill, Pills, useRoom } from './honeycomb';
import { useKid, useOne } from './kid';
import { Word } from './letters';
import { useSay } from './sound';
import { doing, symbolOf, things, wordsOf } from './symbols';
import { w } from './words';

type Side = 'today' | 'wishes';
interface Asked { id: string; title: string; picture: string | null; state: 'waiting' | 'yes' | 'no'; at?: string | null; /** Nobody answered yet, so it can still be taken back. */ open: boolean }

const states = { waiting: { icon: 'clock', words: w('Waiting for a grown-up', 'Esperando a un mayor'), colour: 3 }, yes: { icon: 'check', words: w('Yes!', '¡Sí!'), colour: 0 }, no: { icon: 'moon', words: w('Another day', 'Otro día'), colour: 4 } } as const;

/** Choosing with pictures what to do today, and what to wish for. A grown-up answers. */
export function Wants({ childId, relationshipId, age, side, onSide }: { childId: string; relationshipId: string; age: Age; side: Side; onSide: (side: Side) => void }) {
  const { colours } = useKid();
  const one = useOne();
  const { width } = useRoom();
  const { say } = useSay();
  const { act, busy } = useAction();
  const [typing, setTyping] = useState<string | null>(null);
  const wants = (useWants().data ?? []).filter((x) => x.child_id === childId && x.day === today());
  const wishes = (useKidWishes().data ?? []).filter((x) => x.child_id === childId && !x.got_at);
  const isToday = side === 'today';
  const asked: Asked[] = isToday
    ? wants.map((x) => ({ id: x.id, title: x.title, picture: x.picture, state: x.answer ?? 'waiting', at: x.at, open: !x.answer }))
    : wishes.map((x) => ({ id: x.id, title: x.title, picture: x.picture, state: x.cost ? 'yes' : 'waiting', open: !x.cost }));
  const ask = async (title: string, picture: string | null) => {
    if (!await act(() => (isToday ? askToDo(relationshipId, { child_id: childId, title, picture, day: today() }) : saveKidWish(relationshipId, { child_id: childId, title, picture })))) return false;
    success();
    const { en, es } = wordsOf({ title, picture });
    say(w(`${en}. A grown-up will answer`, `${es}. Un mayor te contestará`));
    return true;
  };
  const takeBack = (a: Asked) => { tick(); void act(() => (isToday ? neverMind(a.id) : deleteKidWish(a.id))); };
  return (
    <View style={{ gap: 16 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel="What to choose" style={{ flexDirection: 'row', justifyContent: 'center', gap: 12 }}>
        {([['today', 'sun', w('Today', 'Hoy')], ['wishes', 'wish', w('My wishes', 'Mis deseos')]] as const).map(([value, glyph, label]) => {
          const on = value === side;
          return (
            <Press key={value} accessibilityRole="radio" accessibilityLabel={label.en} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); say(label); onSide(value); }}
              style={{ flex: 1, maxWidth: 300, minHeight: 76, borderRadius: 38, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colours.c[2] : colours.cell }}>
              <Pic name={glyph} size={34} color={on ? colours.cell : colours.c[2]} /><Word words={label} size={18} color={on ? colours.cell : undefined} />
            </Press>
          );
        })}
      </View>
      {asked.length ? (
        <View style={{ gap: 10, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
          {asked.map((a) => {
            const { icon, words, colour } = states[a.state];
            const state = one(words.en, words.es);
            const text = !isToday && a.state === 'yes' ? one('You’re saving up for it', 'Estás ahorrando para esto') : a.at && age !== 'little' ? `${state} ${one('At', 'A las')} ${a.at.slice(0, 5)}` : state;
            return (
              <View key={a.id} accessible={!a.open} accessibilityLabel={`${a.title}: ${text}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 24, backgroundColor: colours.cell }}>
                <Pic name={symbolOf(a.picture)?.glyph ?? 'star'} size={42} color={colours.c[1]} />
                <View style={{ flex: 1 }}><Word words={wordsOf(a)} size={18} /><T kind="small" size={14}>{text}</T></View>
                <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colours.c[colour] }}><Icon name={icon} size={22} color={colours.cell} /></View>
                {a.open ? <Press accessibilityRole="button" accessibilityLabel={`Take back: ${a.title}`} disabled={busy} onPress={() => takeBack(a)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={24} color={colours.soft} /></Press> : null}
              </View>
            );
          })}
        </View>
      ) : null}
      {age === 'little' ? null : <Pills><Pill words={w('Write something else', 'Escribir otra cosa')} glyph="draw" colour={2} onPress={() => setTyping('')} /></Pills>}
      <Honeycomb width={width} height={0} least={260} most={210} rows={longRows((isToday ? doing : things).length, Math.max(3, Math.floor(width / 170)))} items={(isToday ? doing : things).map((s, i) => {
        const chosen = asked.some((a) => a.picture === s.id);
        return { id: s.id, words: w(s.label, s.es), glyph: s.glyph, colour: i % 7, faded: chosen, disabled: busy || chosen, onPress: () => void ask(s.label, s.id) };
      })} />
      {typing === null ? null : (
        <Sheet title={isToday ? one('Today I’d like to…', 'Hoy me gustaría…') : one('I wish for…', 'Me gustaría…')} onClose={() => setTyping(null)}>
          <Field label={isToday ? one('What would you like to do?', '¿Qué te gustaría hacer?') : one('What would you like?', '¿Qué te gustaría?')} value={typing} onChangeText={setTyping} maxLength={80} autoFocus />
          <Button label={one('Ask', 'Pedir')} busy={busy} disabled={!typing.trim()} onPress={async () => { if (await ask(typing.trim(), null)) setTyping(null); }} />
        </Sheet>
      )}
    </View>
  );
}
