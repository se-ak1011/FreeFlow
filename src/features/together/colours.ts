import { useMemo } from 'react';
import { useLook } from '@/components/ui';
import { shades } from './round';

export type Tone = 'me' | 'partner' | 'kids' | 'gold';
type Rgb = [number, number, number];
const dark: Record<Tone, [Rgb, Rgb]> = { me: [[240, 140, 172], [247, 188, 150]], partner: [[96, 150, 236], [138, 212, 222]], kids: [[168, 140, 246], [242, 164, 220]], gold: [[232, 195, 122], [247, 222, 170]] };
const light: Record<Tone, [Rgb, Rgb]> = { me: [[186, 52, 98], [205, 104, 62]], partner: [[42, 88, 180], [28, 138, 158]], kids: [[108, 72, 194], [186, 78, 148]], gold: [[146, 100, 18], [188, 140, 48]] };
const rgb = (c: Rgb) => `rgb(${c.map(Math.round).join(', ')})`;
const mix = (a: Rgb, b: Rgb, share: number): Rgb => a.map((v, i) => v + (b[i] - v) * share) as Rgb;

/** The threads and the words of each ring, for the background someone has. Greyish for a migraine. */
export function useTones() {
  const { mode, calm, colors, accents } = useLook();
  return useMemo(() => {
    const grey: Rgb = mode === 'dark' ? [150, 150, 158] : [112, 110, 120];
    const pairs = mode === 'dark' ? dark : light;
    const of = (tone: Tone) => {
      const [a, b] = pairs[tone].map((c) => (calm ? mix(c, grey, 0.5) : c));
      return { threads: Array.from({ length: shades }, (_, i) => rgb(mix(a, b, i / (shades - 1)))), word: rgb(mode === 'dark' ? mix(a, [255, 250, 240], 0.3) : mix(a, [0, 0, 0], 0.12)) };
    };
    return { me: of('me'), partner: of('partner'), kids: of('kids'), gold: of('gold'), line: of('gold').threads[0], page: accents.home.page, ink: colors.ink, muted: colors.muted, faint: colors.line };
  }, [mode, calm, colors, accents]);
}
export type Tones = ReturnType<typeof useTones>;
