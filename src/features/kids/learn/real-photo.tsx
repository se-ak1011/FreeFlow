import { Image } from 'expo-image';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Press } from '@/components/motion';
import { tick } from '@/lib/haptics';
import { usePhoto } from '@/lib/photos';
import { useKidItems } from '../api';
import { useKid } from '../kid';

/** The real thing in a circle next to its drawing, if a parent added a photo of one. A tap makes it large. */
export function RealPhoto({ about, size }: { about: string; size: number }) {
  const { colours } = useKid();
  const { width, height } = useWindowDimensions();
  const item = (useKidItems().data ?? []).find((i) => i.kind === 'photo' && i.about === about);
  const source = usePhoto('kids', item?.path ?? null);
  const [large, setLarge] = useState(false);
  if (!item || !source) return null;
  const now = large ? Math.min(width * 0.8, height * 0.55) : size;
  return (
    <Press accessibilityRole="button" accessibilityLabel={large ? 'Make the photo small' : 'A real one: make it large'} onPress={() => { tick(); setLarge(!large); }}>
      <Animated.View key={String(large)} entering={FadeIn.duration(300)}>
        <View style={{ width: now, height: now, borderRadius: now / 2, overflow: 'hidden', borderWidth: 4, borderColor: colours.cell, backgroundColor: colours.cell, boxShadow: '0 3px 14px rgba(46, 53, 54, 0.28)' }}><Image source={source} style={{ width: '100%', height: '100%' }} contentFit="cover" /></View>
      </Animated.View>
    </Press>
  );
}
