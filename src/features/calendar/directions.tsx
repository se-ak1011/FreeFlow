import { Linking, View } from 'react-native';
import { Field } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { notify } from '@/lib/dialogs';
import { tick } from '@/lib/haptics';
import { directionsTo } from '@/lib/maps';
import { radius } from '@/theme';

const go = (place: string) => {
  tick();
  Linking.openURL(directionsTo(place)).catch(() => notify('Google Maps didn’t open. Please try again.'));
};

/** On a line of the calendar: straight to the trip. */
export function DirectionsButton({ place }: { place: string }) {
  const accent = useAccent();
  return (
    <Press accessibilityRole="link" accessibilityLabel={`Directions to ${place}`} hitSlop={6} onPress={() => go(place)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 34, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: accent.soft }}>
      <Icon name="navigation" size={13} color={accent.strong} /><T kind="small" size={12.5} strong color={accent.strong}>Go</T>
    </Press>
  );
}

export function PlaceField({ value, onChange }: { value: string; onChange: (place: string) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <Field label="Address (optional)" placeholder="Street and town, or the name of the place" value={value} onChangeText={onChange} maxLength={300} />
      {value.trim() ? <View style={{ alignSelf: 'flex-start' }}><Button small kind="soft" icon="navigation" label="See the trip in Google Maps" onPress={() => go(value)} /></View> : null}
    </View>
  );
}
