import { View, type TextStyle } from 'react-native';
import { Press } from '@/components/motion';
import { T } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { Pic } from './glyph';
import { useKid } from './kid';
import { useSay } from './sound';
import { written, type Words } from './words';

/** Words in the languages of this child: the first large and strong, the other under it. In clear letters, the way they are written by hand. */
export function Word({ words, size = 24, color, align = 'left', header, lines }: { words: Words; size?: number; color?: string; align?: TextStyle['textAlign']; header?: boolean; lines?: number }) {
  const { colours, language } = useKid();
  const [first, second] = written(words, language);
  return (
    <View style={{ maxWidth: '100%', flexShrink: 1 }}>
      <T strong size={size} color={color ?? colours.ink} numberOfLines={lines} accessibilityRole={header ? 'header' : 'text'} style={{ textAlign: align, lineHeight: Math.ceil(size * 1.22) }}>{first}</T>
      {second ? <T size={Math.max(12.5, size * 0.74)} color={color ?? colours.soft} numberOfLines={lines} style={{ textAlign: align, lineHeight: Math.ceil(Math.max(12.5, size * 0.74) * 1.25) }}>{second}</T> : null}
    </View>
  );
}

/** Says something when it is tapped. */
export function Speaker({ words, size = 52, color, label = 'Say it again' }: { words: Words; size?: number; color?: string; label?: string }) {
  const { colours } = useKid();
  const { tell } = useSay();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={() => { tick(); tell(words); }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? colours.c[0], alignItems: 'center', justifyContent: 'center' }}>
      <Pic name="speaker" size={size * 0.52} color={colours.cell} />
    </Press>
  );
}
