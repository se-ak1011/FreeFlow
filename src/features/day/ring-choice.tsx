import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { taxInside } from '@/features/tour/stops';
import { tick } from '@/lib/haptics';
import { radius, space } from '@/theme';
import { ringsFor } from './rings';
import { homeTop } from './home-top';
import { hasRings } from './tops';

/** Whether the businesses have a ring on the clock. It only matters to someone with a business and a clock that has rings. */
export function useWorkRing() {
  const { settings, change } = useSettings();
  const rings = settings.style.start !== 'cards' && hasRings(homeTop(settings.style));
  return { rings, asks: rings && settings.business, on: Boolean(settings.style.workRing), set: (workRing: boolean) => { tick(); void change({ style: { ...settings.style, workRing } }); } };
}

/** With and without it, side by side: easier to choose from than words. */
export function RingChoice() {
  const { accents, colors } = useLook();
  const accent = useAccent();
  const { couple } = useCouple();
  const { on, set } = useWorkRing();
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Business on the clock">
      {[false, true].map((work) => {
        const rings = ringsFor(couple, work);
        const band = 30 / rings.length;
        const label = work ? 'As a ring too' : 'Only its own shape';
        return (
          <Press key={label} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on === work }} aria-checked={on === work} onPress={() => set(work)}
            style={[styles.option, { backgroundColor: colors.surface, borderColor: on === work ? accent.strong : colors.line }]}>
            <Svg width={84} height={84}>
              {rings.map((r, i) => <Circle key={r} cx={42} cy={42} r={10 + band * (i + 0.5)} fill="none" stroke={accents[r].piece} strokeWidth={band - 1.5} />)}
            </Svg>
            <T kind="label" size={13.5} style={{ textAlign: 'center' }}>{label}</T>
          </Press>
        );
      })}
    </View>
  );
}

/** When someone starts using Business: what is where, and whether it gets a ring if there are any. */
export function BusinessStart({ onClose }: { onClose: () => void }) {
  const { rings } = useWorkRing();
  return (
    <Sheet title="Business is on Home now" onClose={onClose}>
      <T>{taxInside}</T>
      {rings ? (
        <>
          <T kind="label">On your clock as well?</T>
          <RingChoice />
          <T kind="small">A ring shows its to-dos and events. You can change it whenever you like, here in How it works or under Make it yours.</T>
        </>
      ) : null}
      <Button label="Done" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.s },
  option: { flex: 1, alignItems: 'center', gap: 8, padding: space.m, borderRadius: radius.m, borderWidth: 1.5 },
});
