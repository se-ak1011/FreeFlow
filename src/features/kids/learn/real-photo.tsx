import { Image } from 'expo-image';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Press } from '@/components/motion';
import { tick } from '@/lib/haptics';
import { usePhoto } from '@/lib/photos';
import { useKidItems } from '../api';
import { useKid } from '../kid';
import { realPictures } from './real-pictures';

/** The real thing in a circle next to its drawing, a parent's own photo before the one that comes with the app. A tap makes it large. */
export function RealPhoto({ about, size }: { about: string; size: number }) {
  const { colours } = useKid();
  const { width, height } = useWindowDimensions();
  const items = useKidItems();
  const item = (items.data ?? []).find((i) => i.kind === 'photo' && i.about === about);
  const own = usePhoto('kids', item?.path ?? null);
  // While it isn't known yet if there is an own one, nothing, or it would change under her eyes.
  const source = item ? own : items.isLoading ? null : realPictures[about]?.source;
  const [large, setLarge] = useState(false);
  if (!source) return null;
  const now = large ? Math.min(width * 0.8, height * 0.55) : size;
  return (
    <Press accessibilityRole="button" accessibilityLabel={large ? 'Make the photo small' : 'A real one: make it large'} onPress={() => { tick(); setLarge(!large); }}>
      <Animated.View key={String(large)} entering={FadeIn.duration(300)}>
        <View style={{ width: now, height: now, borderRadius: now / 2, overflow: 'hidden', borderWidth: 4, borderColor: colours.cell, backgroundColor: colours.cell, boxShadow: '0 3px 14px rgba(46, 53, 54, 0.28)' }}><Image source={source} style={{ width: '100%', height: '100%' }} contentFit="cover" /></View>
      </Animated.View>
    </Press>
  );
}
