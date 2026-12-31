import { StyleSheet, View } from 'react-native';
import { Press } from '@/components/motion';
import { T, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { addDays, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import type { Area } from '@/theme';
import type { Slot } from './plan';
import { ahead, nextOf, wholeDay, ringOf, ringsFor, type Dot, type Ring } from './rings';
import { useDay, type Day } from './use-day';

export const kindOf = { event: 'event', work: 'event', task: 'task', todo: 'todo', routine: 'reminder', want: 'event' } as const;
export const names: Record<Area, string> = { home: 'Home', me: 'Me', us: 'Us', household: 'Household', business: 'Business', kids: 'Kids', calendar: 'Calendar', money: 'Money', tax: 'Tax pot' };

/** The parts of life someone has, and those they left out of the day on Home. */
function useShown() {
  const { couple, settings } = useCouple();
  const { change } = useSettings();
  const mine = ringsFor(couple, settings.business);
  const off = settings.style.rings ?? [];
  const seen = mine.filter((r) => !off.includes(r));
  // There is always one left.
  const shown = seen.length ? seen : mine.slice(0, 1);
  const toggle = (ring: Ring) => { tick(); void change({ style: { ...settings.style, rings: shown.includes(ring) ? [...mine.filter((r) => !shown.includes(r)), ring] : mine.filter((r) => !shown.includes(r) && r !== ring) } }); };
  return { mine, shown, toggle };
}

/** What is still to come within twelve hours, and what comes next. Work is on its ring and in its cell, but never what someone is told to do next. */
export function useAhead(all: Day) {
  const { me, couple } = useCouple();
  const { shown } = useShown();
  const tomorrow = useDay(addDays(today(), 1));
  const { dots } = ahead(all.slots, tomorrow.slots, all.minute ?? 0);
  const on = (ring: Ring) => ({ slot }: { slot: Slot }) => ringOf(slot, me.id, couple) === ring;
  /** What something is about, and with that its colour. Nothing if that part is left out. */
  const areaOf = (dot: Dot): Area | undefined => { const ring = shown.find((r) => on(r)(dot)); return ring && (dot.slot.forKids || dot.slot.kind === 'want') ? 'kids' : ring; };
  return { shown, tomorrow, dots, whole: wholeDay(all.slots, tomorrow.slots, all.minute ?? 0), areaOf, /** But not what is going on already. */ next: (on: (dot: Dot) => boolean) => nextOf(dots.filter((d) => { const area = areaOf(d); return area && area !== 'business' && !on(d); })) };
}
export type View_ = ReturnType<typeof useAhead>;

/** Which parts of life are in the day on Home, and which colour is whose. */
export function PartsChoice() {
  const { accents } = useLook();
  const { mine, shown, toggle } = useShown();
  return (
    <View style={styles.legend}>
      {mine.map((ring) => {
        const here = shown.includes(ring);
        return (
          <Press key={ring} accessibilityRole="switch" accessibilityLabel={`${names[ring]} in your day`} accessibilityState={{ checked: here }} aria-checked={here} disabled={here && shown.length === 1} hitSlop={4} onPress={() => toggle(ring)}
            style={[styles.chip, { backgroundColor: here ? accents[ring].soft : undefined, borderColor: here ? accents[ring].rim : accents[ring].soft }]}>
            <View style={[styles.key, { borderColor: accents[ring].strong, backgroundColor: here ? accents[ring].strong : undefined }]} />
            <T kind="small" size={13} strong={here} color={here ? accents[ring].strong : undefined}>{names[ring]}</T>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 11, borderRadius: 20, borderWidth: 1.2 },
  key: { width: 10, height: 10, borderRadius: 6, borderWidth: 2 },
});
