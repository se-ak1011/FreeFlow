import { useState } from 'react';
import { View } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { ingredientsFrom } from '@/features/meals/plan';
import { useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import type { FridgeItem } from '@/lib/types';
import { radius, space } from '@/theme';
import { fillKitchen } from './api';
import { Food } from './food';
import { fromName, left, levelOf, questions, type Staple } from './kitchen';

const same = (text: string) => text.trim().toLowerCase();

/** − 6 + */
export function Many({ of, value, onChange, max = 50, least = 0 }: { of: string; value: number; onChange: (value: number) => void; max?: number; least?: number }) {
  const accent = useAccent();
  const turn = (icon: 'minus' | 'plus', label: string, next: number) => (
    <Press accessibilityRole="button" accessibilityLabel={`${label}: ${of}`} hitSlop={4} onPress={() => { tick(); onChange(Math.min(max, Math.max(least, next))); }} style={{ width: 34, height: 38, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={16} color={accent.strong} /></Press>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      {turn('minus', 'Fewer', value - 1)}
      <T strong size={16} allowFontScaling={false} style={{ minWidth: 22, textAlign: 'center' }}>{value}</T>
      {turn('plus', 'More', value + 1)}
    </View>
  );
}

/** What do you have? A few at a time, in the same drawings as the fridge: a tap gives it its colour. */
export function Questions({ items, onClose }: { items: FridgeItem[]; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const { act, busy } = useAction();
  const colors = useColors();
  const accent = useAccent();
  const [step, setStep] = useState(0);
  const old = new Map(items.map((i) => [same(i.name), i]));
  const [had] = useState(() => new Map(questions.flatMap((q) => q.foods).flatMap((f) => { const item = old.get(same(f.name)); return item ? [[f.name, left({ level: item.level, pack: item.pack ?? f.pack }) ?? 1] as const] : []; })));
  const [have, setHave] = useState(had);
  const [more, setMore] = useState('');
  const set = (name: string, many: number | null) => setHave((now) => { const next = new Map(now); if (many === null) next.delete(name); else next.set(name, many); return next; });
  const { title, foods } = questions[step];
  const last = step === questions.length - 1;
  const save = async () => {
    const all = questions.flatMap((q) => q.foods);
    const extra = ingredientsFrom(more).map((n) => fromName(n[0].toUpperCase() + n.slice(1, 60))).filter((f) => !old.has(same(f.name)) && !all.some((a) => same(a.name) === same(f.name)));
    // More than usual makes that the usual.
    const now = (f: Staple, many: number, pack = f.pack) => (pack ? { pack: Math.max(pack, many), level: levelOf(many, Math.max(pack, many)) } : { pack: null, level: 100 });
    const added = [...all.filter((f) => have.has(f.name) && !old.has(same(f.name))).map((f) => ({ f, many: have.get(f.name)! })), ...extra.map((f) => ({ f, many: f.pack ?? 1 }))]
      .map(({ f, many }) => ({ name: f.name, picture: f.picture, place: f.place, ...now(f, many) }));
    const changed = all.flatMap((f) => {
      const item = old.get(same(f.name));
      if (!item || !have.has(f.name) || (item.staple && have.get(f.name) === had.get(f.name))) return [];
      return [{ id: item.id, ...(item.pack ?? f.pack ? now(f, have.get(f.name)!, item.pack ?? f.pack) : { pack: null, level: item.level }) }];
    });
    const removed = all.filter((f) => had.has(f.name) && !have.has(f.name)).map((f) => old.get(same(f.name))!.id);
    if (!added.length && !changed.length && !removed.length) return onClose();
    if (await act(() => fillKitchen(relationshipId, { added, changed, removed }))) { success(); onClose(); }
  };
  return (
    // Whatever was tapped is kept, also when someone stops halfway.
    <Sheet title={title} onClose={() => { if (!busy) void save(); }}>
      <T kind="small" style={{ textAlign: 'center' }}>{step ? `${step + 1} of ${questions.length}` : 'Tap what you have. The app counts it down and writes the shopping list.'}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s }}>
        {foods.map((f) => {
          const many = have.get(f.name);
          const on = many !== undefined;
          return (
            <View key={f.name} style={{ width: '33.33%', padding: 3 }}>
              <View style={{ flexGrow: 1, borderRadius: radius.m, borderWidth: 1.5, borderColor: on ? accent.strong : colors.line, backgroundColor: colors.surface }}>
                <Press accessibilityRole="checkbox" accessibilityLabel={f.name} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); set(f.name, on ? null : f.pack ?? 1); }} style={{ alignItems: 'center', paddingTop: 10, paddingBottom: on && f.count ? 0 : 10, paddingHorizontal: 4, gap: 4 }}>
                  <Food picture={f.picture} level={on ? (f.count && f.pack ? levelOf(many, Math.max(f.pack, many)) : 100) : 0} size={52} />
                  <T size={13} strong={on} numberOfLines={1} color={on ? colors.ink : colors.muted}>{f.name}</T>
                </Press>
                {on && f.count ? <Many of={f.name} value={many} onChange={(n) => set(f.name, n)} /> : null}
              </View>
            </View>
          );
        })}
      </View>
      {last ? <Field label="Something else?" hint="With commas in between." placeholder="Oat milk, bagels, tuna" value={more} onChangeText={setMore} maxLength={600} /> : null}
      <View style={{ flexDirection: 'row', gap: space.s }}>
        {step ? <Button kind="soft" icon="arrow-left" label="Back" onPress={() => { tick(); setStep(step - 1); }} /> : null}
        <View style={{ flex: 1 }}>{last ? <Button label="That’s it" icon="check" busy={busy} onPress={() => void save()} /> : <Button label="Next" onPress={() => { tick(); setStep(step + 1); }} />}</View>
      </View>
    </Sheet>
  );
}
