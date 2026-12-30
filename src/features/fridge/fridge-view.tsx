import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { mark } from '@/lib/data';
import { tick } from '@/lib/haptics';
import type { FridgeItem, FridgePlace } from '@/lib/types';
import { setLevel, showLevel } from './api';
import { Food } from './food';
import { muchOf } from './fridge';
import { inLine, left, low, oneLess } from './kitchen';

const inFridge: { places: FridgePlace[]; label: string }[] = [{ places: ['freezer'], label: 'Freezer' }, { places: ['shelf', 'door'], label: 'Fridge' }, { places: ['drawer'], label: 'Fruit and veg' }];

/** The fridge and the cupboard: everything in lines, with how many are left. A tap takes one. `onOpen` is for changing it. */
export function FridgeView({ items, onOpen }: { items: FridgeItem[]; onOpen: (item: FridgeItem) => void }) {
  const colors = useColors();
  const accent = useAccent();
  const [width, setWidth] = useState(0);
  const [last, setLast] = useState<{ id: string; level: number } | null>(null);
  const change = (id: string, level: number) => { showLevel(id, level); void mark(() => setLevel(id, level), () => showLevel(id, level)); };
  const take = (item: FridgeItem) => {
    // Nothing left to take: then it is about what there is again.
    if (!item.level) return onOpen(item);
    tick(); setLast({ id: item.id, level: item.level }); change(item.id, oneLess(item));
  };
  const at = (places: FridgePlace[]) => inLine(items.filter((i) => places.includes(i.place)));
  const parts = inFridge.map((p) => ({ ...p, list: at(p.places) })).filter((p) => p.list.length);
  const cupboard = at(['cupboard']);
  const shell = { borderColor: accent.frame, backgroundColor: colors.surface };
  const taken = last && items.find((i) => i.id === last.id);
  const lines = (list: FridgeItem[]) => <Lines list={list} width={width - 30} line={accent.frame} onTake={take} onOpen={onOpen} />;
  return (
    <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ gap: 12 }}>
      {width && parts.length ? (
        <View testID="fridge" style={[styles.fridge, shell]}>
          <View aria-hidden style={[styles.handle, { backgroundColor: accent.frame }]} />
          {parts.map((p, i) => <View key={p.label} style={i ? [styles.under, { borderColor: accent.frame }] : null}><Part label={p.label}>{lines(p.list)}</Part></View>)}
        </View>
      ) : null}
      {width && cupboard.length ? (
        <View testID="cupboard" style={[styles.cupboard, shell]}>
          <View aria-hidden style={styles.knobs}>{[0, 1].map((i) => <View key={i} style={[styles.knob, { backgroundColor: accent.frame }]} />)}</View>
          <Part label="Cupboard">{lines(cupboard)}</Part>
        </View>
      ) : null}
      {/* Always as high, so that nothing moves under a finger. */}
      <View accessibilityLiveRegion="polite" style={styles.says}>
        {taken ? (
          <>
            <T size={14.5} numberOfLines={1} style={{ flex: 1 }}>{taken.name}: {muchOf(taken)}</T>
            <Button small kind="plain" label="Undo" onPress={() => { change(taken.id, last.level); setLast(null); }} />
            <Button small kind="plain" label="Change" onPress={() => onOpen(taken)} />
          </>
        ) : <T kind="small" style={{ flex: 1 }}>Tap what you use. Meals you planned come off by themselves.</T>}
      </View>
    </View>
  );
}

const Part = ({ label, children }: { label: string; children: ReactNode }) => <View style={{ gap: 4 }}><T kind="small" size={11.5}>{label}</T>{children}</View>;

/** As many next to each other as fit, each row on a line of its own. */
function Lines({ list, width, line, onTake, onOpen }: { list: FridgeItem[]; width: number; line: string; onTake: (item: FridgeItem) => void; onOpen: (item: FridgeItem) => void }) {
  const colors = useColors();
  const accent = useAccent();
  const each = Math.max(1, Math.floor(width / 58));
  const wide = Math.floor(width / each);
  return (
    <View style={{ gap: 8 }}>
      {Array.from({ length: Math.ceil(list.length / each) }, (_, i) => list.slice(i * each, (i + 1) * each)).map((row, i) => (
        <View key={i}>
          <View aria-hidden style={[styles.line, { backgroundColor: line }]} />
          <View style={{ flexDirection: 'row' }}>
            {row.map((item) => {
              const many = left(item);
              const out = low(item);
              return (
                <Press key={item.id} testID={`food-${item.name}`} accessibilityRole="button" accessibilityLabel={`${item.name}: ${muchOf(item)}${item.level ? '. Take one' : ''}`} onPress={() => onTake(item)} onLongPress={() => { tick(); onOpen(item); }} style={{ width: wide, alignItems: 'center' }}>
                  <Food picture={item.picture} level={item.level} size={42} />
                  <View style={{ height: 3 }} />
                  <T kind="small" size={11} numberOfLines={2} color={item.level ? colors.ink : colors.muted} allowFontScaling={false} style={{ width: wide, textAlign: 'center', paddingHorizontal: 1, paddingTop: 3, lineHeight: 14 }}>{item.name}</T>
                  <View style={styles.many}>
                    {out ? <Icon name="shopping-cart" size={11} color={accent.strong} /> : null}
                    {many === null && !out ? null : <T strong size={13} color={out ? accent.strong : colors.muted} allowFontScaling={false} style={{ lineHeight: 16 }}>{many ?? ''}</T>}
                  </View>
                </Press>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fridge: { borderWidth: 1.5, borderRadius: 22, paddingHorizontal: 13.5, paddingVertical: 12, gap: 10 },
  handle: { position: 'absolute', right: 5, top: 26, width: 3, height: 44, borderRadius: 2 },
  under: { borderTopWidth: 1.5, marginHorizontal: -13.5, paddingHorizontal: 13.5, paddingTop: 10 },
  cupboard: { borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 13.5, paddingVertical: 12 },
  knobs: { position: 'absolute', top: 14, alignSelf: 'center', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 12 },
  knob: { width: 7, height: 7, borderRadius: 4 },
  line: { position: 'absolute', left: 0, right: 0, top: 42, height: 1.5, borderRadius: 1 },
  many: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 16 },
  says: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 4 },
});
