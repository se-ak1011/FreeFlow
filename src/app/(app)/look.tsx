import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Press } from '@/components/motion';
import { Button, Card, Icon, Screen, Section, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { tick } from '@/lib/haptics';
import { pickPhoto, removePhotos, uploadPhoto, usePhoto } from '@/lib/photos';
import { colors, letterings, makeLook, palettes, radius, space, type Area } from '@/theme';

const areas: { value: Area; label: string }[] = [
  { value: 'home', label: 'Our Home' }, { value: 'us', label: 'Us' }, { value: 'money', label: 'Money' }, { value: 'me', label: 'Me' }, { value: 'business', label: 'Business' },
];

export default function YourLook() {
  const { partner } = useCouple();
  const { settings, change } = useSettings();
  const accent = useAccent();
  return (
    <Screen title="Make it yours" audience={partner ? `Only on your side. ${partner.display_name} picks their own` : 'Only on your side'} locked>
      <Section title="Colours">
        <View style={styles.options} accessibilityRole="radiogroup">
          {palettes.map((p) => {
            const { accents } = makeLook(p.value);
            const on = settings.palette === p.value;
            return (
              <Press key={p.value} accessibilityRole="radio" accessibilityLabel={p.label} accessibilityState={{ checked: on }} aria-checked={on}
                onPress={() => { tick(); void change({ palette: p.value }); }} style={[styles.option, { flexBasis: '42%' }, on && { borderColor: accent.strong }]}>
                <View style={{ flexDirection: 'row' }}>
                  {[accents.home.strong, accents.us.strong, accents.home.soft].map((color, i) => <View key={color} style={[styles.dot, { backgroundColor: color, marginLeft: i ? -8 : 0 }]} />)}
                </View>
                <T kind="label">{p.label}</T>
              </Press>
            );
          })}
        </View>
      </Section>

      <Section title="Lettering">
        <View style={styles.options} accessibilityRole="radiogroup">
          {letterings.map((l) => {
            const on = settings.lettering === l.value;
            return (
              <Press key={l.value} accessibilityRole="radio" accessibilityLabel={l.label} accessibilityState={{ checked: on }} aria-checked={on}
                onPress={() => { tick(); void change({ lettering: l.value }); }} style={[styles.option, on && { borderColor: accent.strong }]}>
                <T style={{ fontFamily: l.heading, fontSize: 24 * l.headingScale, lineHeight: 34 }}>Hello</T>
                <T style={{ fontFamily: l.body, fontSize: 14 * l.bodyScale }}>{l.label}</T>
              </Press>
            );
          })}
        </View>
      </Section>

      <Section title="Backgrounds">
        <T kind="small">Put a photo you love behind any space. Only you see it.</T>
        <Card>
          {areas.filter((a) => a.value !== 'business' || settings.business).map((a) => <Background key={a.value} area={a.value} label={a.label} />)}
        </Card>
      </Section>
    </Screen>
  );
}

function Background({ area, label }: { area: Area; label: string }) {
  const { me } = useCouple();
  const { settings, change } = useSettings();
  const { accents } = useLook();
  const [busy, setBusy] = useState(false);
  const path = settings.backgrounds[area] ?? null;
  const source = usePhoto('backgrounds', path);

  const set = async (next: string | null) => {
    const { [area]: old, ...others } = settings.backgrounds;
    const saved = await change({ backgrounds: next ? { ...others, [area]: next } : others });
    const unused = saved ? old : next;
    if (unused) await removePhotos('backgrounds', [unused]).catch(() => {}); // at worst an unused photo stays in private storage
  };
  const choose = async () => {
    try {
      const photo = await pickPhoto('library');
      if (!photo) return;
      setBusy(true);
      await set(await uploadPhoto('backgrounds', me.id, photo));
    } catch (error) {
      notify(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.background}>
      {path ? <Image source={source} style={styles.preview} contentFit="cover" accessible={false} />
        : <View style={[styles.preview, { backgroundColor: accents[area].strong }]}><Icon name="image" size={18} color="#FFFFFF" /></View>}
      <T kind="label" style={{ flex: 1 }}>{label}</T>
      {path ? <Button small kind="plain" label="Remove" disabled={busy} onPress={() => void set(null)} /> : null}
      <Button small kind="soft" label={path ? 'Change' : 'Choose photo'} busy={busy} onPress={() => void choose()} />
    </View>
  );
}

const styles = StyleSheet.create({
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  option: { flexGrow: 1, flexBasis: '28%', minHeight: 84, padding: space.m, gap: space.xs, borderRadius: radius.m, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.surface },
  background: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s },
  preview: { width: 44, height: 56, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center' },
});
