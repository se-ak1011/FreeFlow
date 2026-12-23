import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useCouple } from '@/features/account/session';
import { colors, tones } from '@/theme';
import { T } from './ui';

/** Each partner has a colour, the same on both phones. */
function usePersonTone() {
  const { me, partner } = useCouple();
  const first = !partner || me.id < partner.id ? me.id : partner.id;
  return (id: string) => tones[id === first ? 'sun' : 'sky'];
}

/** Round initial for one of the two partners. */
export function Avatar({ id, size = 30, ring }: { id: string; size?: number; ring?: string }) {
  const { me, partner } = useCouple();
  const tone = usePersonTone()(id);
  const name = id === me.id ? me.display_name : id === partner?.id ? partner.display_name : null;
  if (!name) return null;
  return (
    <View aria-hidden style={[
      { width: size, height: size, borderRadius: size / 2, backgroundColor: tone.soft, alignItems: 'center', justifyContent: 'center' },
      ring ? { borderWidth: 2, borderColor: ring } : null,
    ]}>
      <T kind="label" color={tone.strong} style={{ fontSize: size * 0.42, lineHeight: size * 0.55 }}>{[...name][0].toUpperCase()}</T>
    </View>
  );
}

/** Shows the two of you, or only yourself in private space. */
export function AccountButton({ alone }: { alone?: boolean }) {
  const { me, partner } = useCouple();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Account and partner" onPress={() => router.push('/account')} hitSlop={6}
      style={{ flexDirection: 'row' }}>
      <Avatar id={me.id} size={44} ring={colors.surface} />
      {partner && !alone ? <View style={{ marginLeft: -12 }}><Avatar id={partner.id} size={44} ring={colors.surface} /></View> : null}
    </Pressable>
  );
}
