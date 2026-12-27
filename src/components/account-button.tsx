import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useCouple } from '@/features/account/session';
import { useAbout } from '@/features/profile/api';
import { usePhoto } from '@/lib/photos';
import { useColors } from './look';
import { T, useLook } from './ui';

/** Each partner has a colour, the same on both phones. */
function usePersonTone() {
  const { me, partner } = useCouple();
  const { people } = useLook();
  const first = !partner || me.id < partner.id ? me.id : partner.id;
  return (id: string) => people[id === first ? 0 : 1];
}

/** One of the two partners: their photo, or their initial. `fresh`: a photo that isn't saved yet, or null for none. */
export function Avatar({ id, size = 30, ring, fresh }: { id: string; size?: number; ring?: string; fresh?: string | null }) {
  const { me, partner } = useCouple();
  const tone = usePersonTone()(id);
  const photo = useAbout(id)?.photo_path ?? null;
  const stored = usePhoto('people', fresh === undefined ? photo : null);
  const face = fresh ? { uri: fresh } : stored;
  const name = id === me.id ? me.display_name : id === partner?.id ? partner.display_name : null;
  if (!name) return null;
  return (
    <View aria-hidden style={[
      { width: size, height: size, borderRadius: size / 2, backgroundColor: tone.background, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
      ring ? { borderWidth: 2, borderColor: ring } : null,
    ]}>
      <T kind="label" color={tone.text} size={size * 0.42}>{[...name][0].toUpperCase()}</T>
      {face ? <Image source={face} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} contentFit="cover" /> : null}
    </View>
  );
}

/** Shows the two of you, or only yourself in private space. */
export function AccountButton({ alone }: { alone?: boolean }) {
  const colors = useColors();
  const { me, partner } = useCouple();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Settings and partner" onPress={() => router.push('/account')} hitSlop={6}
      style={{ flexDirection: 'row' }}>
      <Avatar id={me.id} size={44} ring={colors.surface} />
      {partner && !alone ? <View style={{ marginLeft: -12 }}><Avatar id={partner.id} size={44} ring={colors.surface} /></View> : null}
    </Pressable>
  );
}
