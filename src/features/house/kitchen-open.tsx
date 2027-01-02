import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press } from '@/components/motion';
import { Icon, T } from '@/components/ui';
import { setLevel, showLevel, useFridge } from '@/features/fridge/api';
import { RealPictures } from '@/features/fridge/food';
import { muchOf } from '@/features/fridge/fridge';
import { inLine, left, low, oneLess } from '@/features/fridge/kitchen';
import { Questions } from '@/features/fridge/questions';
import { FoodSheet, newFood } from '@/features/fridge/sheets';
import { useMeals } from '@/features/meals/api';
import { mealsOn } from '@/features/meals/plan';
import { MealSheet, newMeal } from '@/features/meals/sheets';
import { mark } from '@/lib/data';
import { addDays, fromDay, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import type { FridgeItem, FridgePlace, Meal } from '@/lib/types';
import { roomPictures } from './pictures';
import { RealFood } from './real-food';
import { shelve } from './shelves';
import { spotOf, surfaces, tall, Writing } from './writing';

const parts: Record<'fridge' | 'cupboard', { label: string; places: FridgePlace[] }[]> = {
  fridge: [{ label: 'Freezer', places: ['freezer'] }, { label: 'Fridge', places: ['shelf', 'door'] }, { label: 'Fruit and veg', places: ['drawer'] }],
  cupboard: [{ label: 'Cupboard', places: ['cupboard'] }],
};
const ink = '#2f2a3d';
const red = '#a3262b';

/** The fridge or the cupboard, open: what there is, with less colour the less there is of it, and in the fridge the meals of the coming days. A tap takes one. */
export function KitchenOpen({ what, size, calm, onClose }: { /** For a migraine: less light. */ calm: boolean; what: 'fridge' | 'cupboard'; size: { width: number; height: number }; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const query = useFridge();
  const meals = useMeals().data ?? [];
  const items = query.data ?? [];
  const [editing, setEditing] = useState<FridgeItem | 'new' | 'all' | null>(null);
  const [meal, setMeal] = useState<Parameters<typeof MealSheet>[0]['start'] | null>(null);
  const [last, setLast] = useState<{ id: string; level: number } | null>(null);
  useEffect(() => { const back = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; }); return () => back.remove(); }, [onClose]);

  const fridge = what === 'fridge';
  const on = surfaces[what];
  const rows = Object.keys(on).filter((k) => k.startsWith('row')).length;
  const { shelves } = shelve(parts[what].map((p) => ({ label: p.label, items: inLine(items.filter((i) => p.places.includes(i.place))) })), rows);
  const width = Math.max(size.width, (size.height * 1000) / tall);
  const scale = width / 1000;
  const full = scale * tall;

  const change = (id: string, level: number) => { showLevel(id, level); void mark(() => setLevel(id, level), () => showLevel(id, level)); };
  const take = (item: FridgeItem) => {
    // Nothing left to take: then it is about what there is again.
    if (!item.level) return setEditing(item);
    tick(); setLast({ id: item.id, level: item.level }); change(item.id, oneLess(item));
  };
  const taken = last && items.find((i) => i.id === last.id);
  const days = Array.from({ length: 6 }, (_, i) => addDays(today(), i));
  const nameOf = (day: string, i: number) => (i ? fromDay(day).toLocaleDateString('en-GB', { weekday: 'long' }) : 'Today');
  /** What the day is about: dinner, or else what there is. */
  const mainOf = (day: string): Meal | undefined => { const all = mealsOn(meals, day); return all.find((m) => m.meal === 'dinner') ?? all[0]; };
  const fill = () => { tick(); setEditing('all'); };

  return (
    <Animated.View testID={`open-${what}`} entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={[StyleSheet.absoluteFill, { backgroundColor: fridge ? '#8e99a4' : '#0f1526', zIndex: 20 }]}>
      <Animated.View entering={ZoomIn.duration(260).withInitialValues({ transform: [{ scale: 0.82 }] })} style={{ flex: 1 }}>
        <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ width: size.width, height: full > size.height + 1 ? full + insets.bottom : full, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: (size.width - width) / 2, width, height: full }}>
            <Image source={roomPictures[what]} style={StyleSheet.absoluteFill} contentFit="fill" />
            {fridge ? days.map((day, i) => {
              const main = mainOf(day);
              const tape = on[`meal${i}`];
              return (
                <View key={day} style={StyleSheet.absoluteFill} pointerEvents="box-none">
                  <Writing on={tape} scale={scale} words={[
                    { text: nameOf(day, i), x: 0.03, y: 0.68, size: 0.46, max: 0.36, color: i ? '#6a5f6b' : red },
                    { text: main?.title || 'Nothing yet', x: 0.97, y: 0.7, size: main?.title ? 0.56 : 0.46, max: 0.57, align: 'right', color: main?.title ? ink : '#8a7f86' },
                  ]} />
                  <Pressable accessibilityRole="button" accessibilityLabel={`${nameOf(day, i)}: ${main?.title || 'nothing yet, plan a meal'}`} onPress={() => { tick(); setMeal(main ?? newMeal(day)); }}
                    style={({ pressed }) => [spotOf(tape, scale, 40), { borderRadius: 8, backgroundColor: pressed ? 'rgba(120, 90, 40, 0.18)' : undefined }]} />
                </View>
              );
            }) : null}
            {calm ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(40, 40, 48, 0.34)' }]} /> : null}
            {shelves.map((shelf, i) => <Row key={i} shelf={shelf.items} index={i} what={what} scale={scale} onTake={take} onOpen={(item) => { tick(); setEditing(item); }} />)}
          </View>
        </ScrollView>
      </Animated.View>

      {query.data && !shelves.length ? (
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 28, paddingTop: fridge ? size.height * 0.25 : 28 }]}>
          <View style={{ backgroundColor: '#141826f2', borderRadius: 28, borderWidth: 1.5, borderColor: '#d9b98166', padding: 22, gap: 14, maxWidth: 330 }}>
            <T kind="heading" color="#f6efe4" style={{ textAlign: 'center' }}>What’s in your kitchen?</T>
            <T color="#d9d3dc" style={{ textAlign: 'center' }}>Tap what you have, once. It fills the fridge and the cupboard, and loses its colour as you use it.</T>
            <Gold label="Fill my kitchen" icon="check-square" onPress={fill} />
          </View>
        </View>
      ) : null}

      <View style={{ position: 'absolute', top: insets.top + 6, left: 14, right: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
        <Press accessibilityRole="button" accessibilityLabel={`Close the ${what}`} onPress={() => { tick(); onClose(); }} style={styles.round}><Icon name="x" size={23} color="#f6efe4" /></Press>
      </View>
      {/* Always as high, so that nothing moves under a finger. */}
      <View accessibilityLiveRegion="polite" style={[styles.foot, { bottom: insets.bottom + 10 }]}>
        {taken ? (
          <>
            <T color="#f6efe4" numberOfLines={1} style={{ flex: 1, paddingLeft: 6 }}>{`${taken.name}: ${muchOf(taken)}`}</T>
            <Plain label="Undo" onPress={() => { tick(); change(taken.id, last.level); setLast(null); }} />
            <Plain label="Change" onPress={() => { tick(); setEditing(taken); }} />
          </>
        ) : (
          <>
            <Plain icon="check-square" label="What do you have?" onPress={fill} />
            <Plain icon="plus" label="Add one" name="Add something to the kitchen" onPress={() => { tick(); setEditing('new'); }} />
          </>
        )}
      </View>
      <RealPictures value={real}>
        {editing === 'all' ? <Questions items={items} onClose={() => setEditing(null)} />
          : editing ? <FoodSheet start={editing === 'new' ? { ...newFood(), place: fridge ? 'shelf' : 'cupboard' } : editing} onClose={() => setEditing(null)} /> : null}
      </RealPictures>
      {meal ? <MealSheet start={meal} onClose={() => setMeal(null)} /> : null}
    </Animated.View>
  );
}

/** What stands on one shelf, with its name on the edge. */
function Row({ shelf, index, what, scale, onTake, onOpen }: { shelf: FridgeItem[]; index: number; what: 'fridge' | 'cupboard'; scale: number; onTake: (item: FridgeItem) => void; onOpen: (item: FridgeItem) => void }) {
  const [edge, bay] = [surfaces[what][`row${index}`], spotOf(surfaces[what][`bay${index}`], scale, 0)];
  const strip = spotOf(edge, scale, 0);
  const each = Math.min(9, Math.max(5, shelf.length));
  const wide = strip.width / each;
  const size = Math.min(bay.height * 0.98, wide * 1.12);
  const start = (1 - shelf.length / each) / 2;
  const height = strip.top + strip.height - bay.top;
  const many = shelf.length > 9;
  const foods = shelf.map((item, i) => (
    <Press key={item.id} testID={`food-${item.name}`} accessibilityRole="button" accessibilityLabel={`${item.name}: ${muchOf(item)}${item.level ? '. Take one' : ''}`} onPress={() => onTake(item)} onLongPress={() => onOpen(item)}
      style={{ position: 'absolute', left: many ? i * wide : (start + i / each) * strip.width, top: 0, width: wide, height, alignItems: 'center' }}>
      <View style={{ position: 'absolute', bottom: strip.height - size * 0.055 }}><RealFood picture={item.picture} level={item.level} size={size} /></View>
      {many ? <T size={11} color={low(item) ? red : ink} numberOfLines={1} allowFontScaling={false} style={{ position: 'absolute', bottom: strip.height * 0.1, maxWidth: wide - 4, lineHeight: strip.height * 0.8 }}>{nameOf(item)}</T> : null}
    </Press>
  ));
  return (
    <>
      {many ? null : <Writing on={edge} scale={scale} words={shelf.map((item, i) => ({ text: nameOf(item), x: start + (i + 0.5) / each, y: 0.72, size: 0.66, max: 0.94 / each, align: 'middle' as const, color: low(item) ? red : ink }))} />}
      <View style={{ position: 'absolute', left: strip.left, top: bay.top, width: strip.width, height }}>
        {many ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ width: wide * shelf.length, height }}>{foods}</ScrollView> : foods}
      </View>
    </>
  );
}
const real = (food: Parameters<typeof RealFood>[0]) => <RealFood {...food} />;
const nameOf = (item: FridgeItem) => { const many = left(item); return many ? `${item.name} ${many}` : item.name; };

export const Gold = ({ label, icon, onPress }: { label: string; icon?: Parameters<typeof Icon>[0]['name']; onPress: () => void }) => (
  <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ minHeight: 50, borderRadius: 25, backgroundColor: '#d9b981', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 }}>
    {icon ? <Icon name={icon} size={18} color="#171522" /> : null}<T kind="label" size={17} color="#171522">{label}</T>
  </Press>
);
const Plain = ({ label, name = label, icon, onPress }: { label: string; name?: string; icon?: Parameters<typeof Icon>[0]['name']; onPress: () => void }) => (
  <Press accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={{ minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 12 }}>
    {icon ? <Icon name={icon} size={17} color="#e9c88f" /> : null}<T kind="label" size={15.5} color="#f0d9ae">{label}</T>
  </Press>
);
const styles = StyleSheet.create({
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#141826e6', borderWidth: 1.2, borderColor: '#d9b98166', alignItems: 'center', justifyContent: 'center' },
  foot: { position: 'absolute', left: 12, right: 12, minHeight: 52, borderRadius: 26, backgroundColor: '#141826ee', borderWidth: 1.2, borderColor: '#d9b98155', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', paddingHorizontal: 8 },
});
