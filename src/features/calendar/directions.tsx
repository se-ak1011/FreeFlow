import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Chips, Field } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { notify } from '@/lib/dialogs';
import { tick } from '@/lib/haptics';
import { directionsTo } from '@/lib/maps';
import { radius, space } from '@/theme';
import { useWays } from './use-way';
import { inWords, placeKey } from './way';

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
      <WayThere place={value} />
    </View>
  );
}

const lengths = [5, 10, 15, 20, 30, 45, 60, 90];

/** How long it takes to get there, so that the morning leaves time for it. */
function WayThere({ place }: { place: string }) {
  // Only once they have stopped typing.
  const [settled, setSettled] = useState(place);
  useEffect(() => { const later = setTimeout(() => setSettled(place), 900); return () => clearTimeout(later); }, [place]);
  const { ways: [way], allowed, ask, set } = useWays([settled]);
  const [open, setOpen] = useState(false);
  if (placeKey(settled).length < 3 || placeKey(place) !== placeKey(settled) || allowed === undefined) return null;
  const { minutes, own, busy } = way;
  const choose = (next: number | null) => { tick(); setOpen(false); void set(settled, next); };
  return (
    <View style={{ gap: space.s }}>
      {minutes === null && !busy && !allowed && !open ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          <Button small kind="soft" icon="clock" label="How long to get there?" onPress={() => void ask().then((yes) => { if (!yes) setOpen(true); })} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <T kind="small" style={{ flexShrink: 1 }}>{busy ? 'Looking how far it is…' : minutes === null ? 'I can’t tell how far that is.' : own ? `${inWords(minutes)} to get there.` : `About ${inWords(minutes)} from where you are now.`}</T>
          {busy || open ? null : <Button small kind="plain" label={minutes === null ? 'Set it' : 'Change'} onPress={() => { tick(); setOpen(true); }} />}
        </View>
      )}
      {open ? <Chips label="How long does it take you?" options={[...lengths.map((l) => ({ value: l as number | null, label: inWords(l) })), ...(own && allowed ? [{ value: null, label: 'Work it out' }] : [])]} value={own ? minutes : -1} onChange={choose} /> : null}
    </View>
  );
}
