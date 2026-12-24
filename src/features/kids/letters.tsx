import { createContext, use } from 'react';
import { Text, View } from 'react-native';
import { Press } from '@/components/motion';
import { T } from '@/components/ui';
import { tick } from '@/lib/haptics';

/** Every letter gets the next colour. The first set is light, for a blackboard, the others can be read on the pastel tiles. */
const chalks = ['#FFD9EC', '#BFE3FF', '#FFF3A6', '#C4F2C8', '#E2D0FF', '#FFD0A3'];
const pens = ['#7A3FF2', '#D42C74', '#C2560B', '#1B7F45', '#1F62C4', '#C02B2B'];

/** What titles in the kids' space are written with. `line` as in the letterings of the theme. */
export const crayons = [
  { value: 'chalk', label: 'Chalk', font: 'RubikDirt_400Regular', line: 1.24, scale: 0.98, colours: chalks },
  { value: 'pens', label: 'Colouring pens', font: 'RubikMarkerHatch_400Regular', line: 1.24, scale: 1.04, colours: pens },
  { value: 'paint', label: 'Paint', font: 'FingerPaint_400Regular', line: 1.5, scale: 1, colours: pens },
  { value: 'plain', label: 'Plain', font: null, line: 0, scale: 1, colours: [] },
] as const;

export const LettersContext = createContext('chalk');

/** A title for children, each letter in another colour. Chalk brings its own little blackboard. */
export function Letters({ children, size = 21, fit, lines, header, kind: given }: {
  children: string; size?: number;
  /** Shrinks to stay on one line. */
  fit?: boolean;
  lines?: number;
  header?: boolean;
  /** Instead of what this child has. */
  kind?: string;
}) {
  const kept = use(LettersContext);
  const kind = crayons.find((k) => k.value === (given ?? kept)) ?? crayons[0];
  const rest = { accessibilityRole: header ? 'header' : 'text', numberOfLines: fit ? 1 : lines, adjustsFontSizeToFit: fit } as const;
  if (!kind.font) return <T kind="heading" size={size} {...rest} style={{ textAlign: 'center', paddingHorizontal: 5 }}>{children}</T>;
  const fontSize = size * kind.scale;
  // These letters are wide, so words need more room between them than the fonts give.
  const gap = kind.value === 'paint' ? ' ' : '\u00A0 ';
  let nth = 0;
  const text = (
    <Text {...rest} accessibilityLabel={children} style={{ fontFamily: kind.font, fontSize, lineHeight: Math.ceil(fontSize * kind.line), textAlign: 'center' }}>
      {[...children].map((letter, i) => (/\s/.test(letter) ? gap : <Text key={i} style={{ color: kind.colours[nth++ % kind.colours.length] }}>{letter}</Text>))}
    </Text>
  );
  return kind.value === 'chalk' ? (
    <View style={{ maxWidth: '100%', paddingVertical: size / 5, paddingHorizontal: size / 1.8, borderRadius: size / 2.4, borderWidth: Math.max(2, size / 9), borderColor: '#B4875A', backgroundColor: '#25352D' }}>{text}</View>
  ) : <View style={{ maxWidth: '100%' }}>{text}</View>;
}

/** For parents, in a child's profile. */
export function LettersPicker({ name, value, onChange }: { name: string; value: string; onChange: (value: string) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <T kind="label">Letters in their space</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="Letters in their space" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {crayons.map((k) => {
          const on = k.value === value;
          return (
            <Press key={k.value} accessibilityRole="radio" accessibilityLabel={k.label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(k.value); }}
              style={{ width: '48.5%', minHeight: 92, padding: 8, gap: 6, borderRadius: 18, alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F6F1FF', borderWidth: 3, borderColor: on ? '#6B3FC0' : '#F6F1FF' }}>
              <View style={{ flex: 1, justifyContent: 'center', maxWidth: '100%' }}>
                {k.font ? <Letters kind={k.value} size={22} fit>{name || 'Hello'}</Letters> : <T kind="heading" size={22} color="#2B2440" accessibilityRole="text" numberOfLines={1}>{name || 'Hello'}</T>}
              </View>
              <T kind="small" size={13} strong={on} color="#4B3F73">{k.label}</T>
            </Press>
          );
        })}
      </View>
    </View>
  );
}
