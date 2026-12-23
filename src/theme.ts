export const colors = {
  background: '#F4F5F2',
  surface: '#FFFFFF',
  ink: '#1F2A2E',
  muted: '#5C686A',
  line: '#DCE1DC',
  danger: '#A8321F',
  dangerSoft: '#FAE9E5',
};

/** Each environment has its own colour, so you always know whether you are in shared or private space. */
export const accents = {
  home: { strong: '#2E6355', soft: '#E1ECE6' },
  us: { strong: '#97405A', soft: '#F5E5E9' },
  me: { strong: '#48538C', soft: '#E6E8F3' },
};
export type Accent = (typeof accents)[keyof typeof accents];

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36 };
export const radius = { s: 10, m: 16, pill: 999 };

export const fonts = {
  heading: 'Newsreader_500Medium',
  body: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  strong: 'Figtree_600SemiBold',
};
