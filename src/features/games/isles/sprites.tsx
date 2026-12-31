import { memo } from 'react';
import { type ViewStyle } from 'react-native';
import Svg, { G, Path, SvgXml } from 'react-native-svg';
import { creatureArt, darkLantern, lantern, octopus, things } from './art';
import type { Kind, Species } from './creatures';

/** The isles are always at dusk, whatever the app looks like. */
export const dusk = { gold: '#D5BA86', ink: '#EDEEF5', muted: '#B0B0B9', deep: '#0C0C0F', panel: '#17171B', line: '#33333B' };
export const kindColor: Record<Kind, string> = { tide: '#4C9AC4', ember: '#D9825C', moss: '#5C9A78' };

export const glow = '<defs><radialGradient id="glow"><stop offset="0" stop-color="#F2D9A0" stop-opacity=".55"/><stop offset="1" stop-color="#F2D9A0" stop-opacity="0"/></radialGradient></defs>';
/** Around the middle, so far in every direction. */
const field = (r: number, art: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-r} ${-r} ${2 * r} ${2 * r}">${art.includes('#glow') ? glow : ''}${art}</svg>`;

const made = new Map<string, string>();
const once = (key: string, make: () => string) => made.get(key) ?? (made.set(key, make()), made.get(key)!);

const Drawing = memo(function Drawing({ xml, size, style }: { xml: string; size: number; style?: ViewStyle }) {
  return <SvgXml pointerEvents="none" xml={xml} width={size} height={size} style={style} />;
});
export type CreaturePicture = Species | 'keeperLit';
/** One nobody has met yet is only a shadow. */
const hidden = (art: string) => art.replace(/(fill|stroke)="(?!none)[^"]*"/g, '$1="#2B2B33"').replace(/ opacity="[^"]*"/g, '');
export function Creature({ of, size, turned, shadow, style }: { of: CreaturePicture; size: number; turned?: boolean; shadow?: boolean; style?: ViewStyle }) {
  const xml = once(`${of}${turned}${shadow}`, () => { const art = shadow ? hidden(creatureArt[of]) : creatureArt[of]; return field(of.startsWith('keeper') ? 196 : 112, turned ? `<g transform="scale(-1 1)">${art}</g>` : art); });
  return <Drawing xml={xml} size={size} style={style} />;
}
export type ThingName = keyof typeof things;
export const Thing = ({ of, size, style }: { of: ThingName; size: number; style?: ViewStyle }) => <Drawing xml={once(of, () => field(32, things[of]))} size={size} style={style} />;
export const Octopus = ({ size, style }: { size: number; style?: ViewStyle }) => <Drawing xml={once('octopus', () => field(17, octopus))} size={size} style={style} />;
export const Lantern = ({ lit = true, size, style }: { lit?: boolean; size: number; style?: ViewStyle }) => <Drawing xml={once(`lantern${lit}`, () => field(lit ? 26 : 18, lit ? lantern : darkLantern))} size={size} style={style} />;

const signs: Record<Kind, string> = { tide: 'M0-9C6-2 8 1 8 4A8 8 0 0 1-8 4C-8 1-6-2 0-9z', ember: 'M1-10c1 5 7 7 7 13A8 8 0 0 1-8 3c0-3 2-4 3-7 2 1 2 2 3 3 1-3 2-5 3-9z', moss: 'M-8 7C-9-4-1-9 9-8 9 3 3 9-6 6M-8 9L2-2' };
/** Each kind has a shape as well as a colour. */
export const KindSign = ({ of, size = 20, color }: { of: Kind; size?: number; color: string }) => (
  <Svg width={size} height={size} viewBox="-12 -12 24 24"><G fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"><Path d={signs[of]} fill={of === 'moss' ? 'none' : color} /></G></Svg>
);
