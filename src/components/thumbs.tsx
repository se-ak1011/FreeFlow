import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useColors } from '@/components/look';
import { radius, space } from '@/theme';
import { Icon } from './ui';

const across = 3;
/** Small pictures, three next to each other. Their size is worked out first: on Android, pictures sized in percentages inside a moving card stayed empty. */
export function Thumbs({ children }: { children: (size: number) => ReactNode }) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
      {width ? children(Math.floor((width - space.s * (across - 1)) / across)) : null}
    </View>
  );
}

/** One of them. Until its picture is there, or if it can't be loaded, it shows an icon. */
export function Thumb({ size, source, label, onPress, children }: { size: number; source: { uri: string; cacheKey: string } | null; label: string; onPress: () => void; children?: ReactNode }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: size, height: size, borderRadius: radius.s, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <Icon name="image" size={20} color={colors.muted} />
      {source ? <Image source={source} style={{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: radius.s }} contentFit="cover" /> : null}
      {children}
    </Pressable>
  );
}
