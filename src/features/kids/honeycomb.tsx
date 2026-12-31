import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press } from '@/components/motion';
import { Cell, Shadow } from '@/components/organic';
import { tick } from '@/lib/haptics';
import { comb, tall } from './comb';
import { Pic } from './glyph';
import type { Glyph } from './glyphs';
import { useKid } from './kid';
import { Word } from './letters';
import type { Words } from './words';

/** The room under the line with the title. */
export function useRoom() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return { width: Math.min(1100, width - insets.left - insets.right - 32), height: height - insets.top - insets.bottom - 120, wide: width > 700 && width > height };
}

/** `#RRGGBB` with a share of see-through. */
export const faint = (color: string, share: number) => `${color}${Math.round(share * 255).toString(16).padStart(2, '0')}`;

export interface CombItem {
  id: string;
  /** What it is called for a screen reader, if not by its English name. */
  label?: string;
  words?: Words;
  /** Which of the seven colours it has. */
  colour: number;
  glyph?: Glyph;
  /** Instead of a glyph, as wide as it is told. */
  draw?: (width: number) => ReactNode;
  on?: boolean; faded?: boolean; disabled?: boolean;
  onPress?: () => void;
}

/** Things to choose from, in cells that lie into each other. */
export function Honeycomb({ items, width, height, least = 0, most = 260, rows }: { items: CombItem[]; width: number; height: number; least?: number; most?: number; rows?: number[] }) {
  const { colours } = useKid();
  const { size, cells, ...whole } = comb(items.length, width, height, { least, most, rows });
  const high = size * tall;
  // Where the slanted sides of two cells meet, a finger belongs to the one it is closer to.
  const slant = high * 0.11;
  return (
    <View style={{ width: whole.width, height: whole.height, alignSelf: 'center' }}>
      {/* On a dark page the colours would shine, so there is less of them. */}
      {items.length > 14 ? null : items.map((item, i) => <View key={item.id} pointerEvents="none" style={{ position: 'absolute', left: cells[i].x, top: cells[i].y, opacity: colours.dark ? 0.35 : 1 }}><Shadow width={size} height={high} color={colours.c[item.colour]} /></View>)}
      {items.map((item, i) => {
        const color = colours.c[item.colour];
        return (
          <View key={item.id} pointerEvents="box-none" style={{ position: 'absolute', left: cells[i].x, top: cells[i].y, width: size, height: high, opacity: item.faded ? 0.38 : 1 }}>
            <View pointerEvents="none" style={{ position: 'absolute' }}><Cell width={size} fill={item.on ? colours.yes : colours.cell} line={faint(color, 0.7)}>{null}</Cell></View>
            <Press accessibilityRole="button" accessibilityLabel={item.label ?? item.words?.en} accessibilityState={{ disabled: Boolean(item.disabled) }} disabled={item.disabled || !item.onPress} onPress={() => { tick(); item.onPress?.(); }}
              style={{ position: 'absolute', left: 0, right: 0, top: slant, bottom: slant, alignItems: 'center', justifyContent: 'center', gap: size * 0.045, paddingHorizontal: size * 0.08 }}>
              {item.draw ? item.draw(size) : item.glyph ? <Pic name={item.glyph} size={size * (item.words ? 0.34 : 0.5)} color={color} /> : null}
              {item.words ? <Word words={item.words} size={Math.max(13, size * 0.105)} align="center" /> : null}
            </Press>
          </View>
        );
      })}
    </View>
  );
}

/** A choice with a picture and words in one line, for tabs and buttons. */
export function Pill({ words, glyph, colour = 0, on, tab, onPress, disabled }: { words: Words; glyph?: Glyph; colour?: number; on?: boolean; tab?: boolean; disabled?: boolean; onPress: () => void }) {
  const { colours } = useKid();
  const color = colours.c[colour];
  // Three tabs stay in one line on a phone.
  const small = useRoom().width < 420;
  return (
    <Press accessibilityRole={tab ? 'tab' : 'button'} accessibilityLabel={words.en} accessibilityState={{ selected: tab ? Boolean(on) : undefined, disabled }} aria-selected={tab ? Boolean(on) : undefined} disabled={disabled} onPress={() => { tick(); onPress(); }}
      style={{ minHeight: 58, flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: small ? 6 : 9, paddingVertical: 7, paddingHorizontal: small ? 10 : 16, borderRadius: 30, borderWidth: 1.5, borderColor: faint(color, 0.7), backgroundColor: on ? color : colours.cell, opacity: disabled ? 0.5 : 1 }}>
      {glyph ? <Pic name={glyph} size={small ? 21 : 25} color={on ? colours.cell : color} /> : null}
      <Word words={words} size={small ? 14.5 : 16.5} color={on ? colours.cell : undefined} />
    </Press>
  );
}
export const Pills = ({ children, label }: { children: ReactNode; label?: string }) => <View accessibilityRole={label ? 'tablist' : undefined} accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>{children}</View>;
