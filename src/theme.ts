export const colors = {
  background: '#F6F3FC',
  surface: '#FFFFFF',
  ink: '#231A3A',
  muted: '#5F587A',
  line: '#DDD6EC',
  danger: '#B3261E',
  dangerSoft: '#FCE4E1',
};

/** Each area has its own purple, so you always know whether you are in shared or private space. */
export const accents = {
  home: { strong: '#7440C6', soft: '#E3D3FC', page: '#FAF6FF', wave: '#9A6CE2' },
  us: { strong: '#6E2F80', soft: '#E8D0F1', page: '#FBF6FD', wave: '#9455A7' },
  me: { strong: '#51409F', soft: '#D9D1F8', page: '#F7F5FF', wave: '#7763C8' },
};
export type Accent = (typeof accents)[keyof typeof accents];

/** Purples for tiles and rows. `strong` is readable as text on `soft` and behind white icons. */
export const tones = {
  violet: { strong: '#7440C6', soft: '#E3D3FC' },
  lilac: { strong: '#7A46A6', soft: '#EFE1FD' },
  periwinkle: { strong: '#564ABE', soft: '#D8D5FD' },
  aubergine: { strong: '#451A5E', soft: '#CFB9E8' },
  plum: { strong: '#6E2F80', soft: '#E8D0F1' },
  indigo: { strong: '#51409F', soft: '#D9D1F8' },
};
export type Tone = keyof typeof tones;

/** One bubble is light and the other dark, so the two of you are easy to tell apart. */
export const people = [
  { background: '#DCC8FF', text: '#451A5E' },
  { background: '#5F4BC9', text: '#FFFFFF' },
];

/** Slices of the plans chart, in the order they are drawn. They differ in lightness as well as hue; `faded` is for slices that are not selected. */
export const planColors = {
  done: { fill: '#9A5CE0', faded: '#EADDF9' },
  todo: { fill: '#D3C2F8', faded: '#F3EDFD' },
  today: { fill: '#5A48C8', faded: '#D7D2F3' },
  overdue: { fill: '#451A5E', faded: '#D3C8DA' },
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36 };
export const radius = { s: 12, m: 22, pill: 999 };

export const fonts = {
  heading: 'Fredoka_600SemiBold',
  body: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  strong: 'Figtree_600SemiBold',
};
