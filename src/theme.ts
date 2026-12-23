export const colors = {
  background: '#F5F6FA',
  surface: '#FFFFFF',
  ink: '#1E2433',
  muted: '#5A6275',
  line: '#DDE1EA',
  danger: '#B3261E',
  dangerSoft: '#FCE4E1',
};

/** Each area has its own colour, so you always know whether you are in shared or private space. */
export const accents = {
  home: { strong: '#0B7A63', soft: '#CDF1E6', page: '#F0FAF7', wave: '#2BA88B' },
  us: { strong: '#C2255C', soft: '#FFDCE7', page: '#FFF4F7', wave: '#E2557F' },
  me: { strong: '#5A3FD0', soft: '#E3DDFF', page: '#F6F4FF', wave: '#8168E8' },
};
export type Accent = (typeof accents)[keyof typeof accents];

/** Colours for tiles and people. `strong` is readable as text on `soft` and behind white icons. */
export const tones = {
  leaf: { strong: '#0B7A63', soft: '#CDF1E6' },
  sun: { strong: '#8F5600', soft: '#FFE7A8' },
  sky: { strong: '#1B5FB8', soft: '#D3E6FF' },
  coral: { strong: '#B23A17', soft: '#FFDACE' },
  berry: { strong: '#C2255C', soft: '#FFDCE7' },
  grape: { strong: '#5A3FD0', soft: '#E3DDFF' },
};
export type Tone = keyof typeof tones;

/** Slices of the plans chart, in the order they are drawn. Checked for colour blindness in this order; `faded` is for slices that are not selected. */
export const planColors = {
  done: { fill: '#00A37F', faded: '#BFE8DF' },
  todo: { fill: '#257DE0', faded: '#C9DFF7' },
  today: { fill: '#F2A600', faded: '#FCE9BF' },
  overdue: { fill: '#EC4647', faded: '#FAD1D1' },
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36 };
export const radius = { s: 12, m: 22, pill: 999 };

export const fonts = {
  heading: 'Fredoka_600SemiBold',
  body: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  strong: 'Figtree_600SemiBold',
};
