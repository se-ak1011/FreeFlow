/** Text, lines and surfaces of one palette, on its dark or on its light background. */
export interface Colors {
  surface: string; ink: string; muted: string; line: string; danger: string; dangerSoft: string;
  /** A box to type in, on a coloured card. */
  well: string;
  /** The round part of a switch. */
  knob: string;
  /** A switch that is off. */
  off: string;
  shade: string;
}
export type Mode = 'light' | 'dark';

/** How urgent something is. `strong` is readable as text on cards, `fill` is for dots. */
export const urgencies = [
  { value: 'green', fill: '#35B45E', label: 'All good', icon: 'check-circle', dark: { strong: '#6FD08C', soft: '#12301D' }, light: { strong: '#1D6B37', soft: '#DDF3E3' } },
  { value: 'orange', fill: '#F0913A', label: 'Worth a look', icon: 'eye', dark: { strong: '#FFB057', soft: '#3A2609' }, light: { strong: '#8A4B00', soft: '#FFE9CC' } },
  { value: 'red', fill: '#E5342C', label: 'Urgent', icon: 'alert-circle', dark: { strong: '#FF8B80', soft: '#451511' }, light: { strong: '#A31F18', soft: '#FCE0DD' } },
] as const;
export type Urgency = (typeof urgencies)[number]['value'];

/** The light on what can't wait: warm gold, that stands out without sounding an alarm. The card itself has `line` and `halo`, what it is about inside the card the lighter `inner` and `tint`. */
export const glow = {
  dark: { line: '#E8BE62', halo: '0 0 0 1px rgba(232, 190, 98, 0.55)', inner: 'rgba(255, 233, 176, 0.55)', tint: 'rgba(255, 226, 150, 0.14)' },
  light: { line: '#B98500', halo: '0 0 0 1px rgba(185, 133, 0, 0.5)', inner: 'rgba(217, 154, 0, 0.45)', tint: 'rgba(255, 209, 92, 0.32)' },
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36 };
export const radius = { s: 12, m: 22, pill: 999 };

export type Area = 'home' | 'household' | 'us' | 'money' | 'me' | 'calendar' | 'business' | 'tax' | 'kids';

type Space = Exclude<Area, 'home'>;
/** A palette on one background. Everything is flat and quiet: nearly all of it is `page` and `surface`, and `accent` is the one colour that stands out, for what matters now and for buttons. */
interface Scheme { page: string; surface: string; ink: string; muted: string; accent: string; /** Words on a button. */ on: string; /** Which space something belongs to. */ spaces: Record<Space, string>; /** Pieces in the full colour of their space, with white on them. */ bold?: boolean; /** How light a dark piece of a space is, where it isn't as usual. */ depth?: Partial<Record<Space, number>>; /** Light pieces with dark words, or nearly black ones with a coloured line around them, instead of deep ones. For dark pages. */ kind?: 'soft' | 'lines' }

const inSpaces = (household: string, us: string, me: string, business: string, kids: string, calendar: string, money: string, tax: string): Record<Space, string> => ({ household, us, me, business, kids, calendar, money, tax });

export type Tone = 'violet' | 'lilac' | 'periwinkle' | 'aubergine' | 'plum' | 'indigo';
/** The colour a card has of its own: that of a space. */
const toneOf: Record<Tone, Space> = { violet: 'household', lilac: 'tax', periwinkle: 'calendar', aubergine: 'us', plum: 'business', indigo: 'kids' };

/** Hue angles for the main, second and third colour, and how strong the colours are. */
export interface Recipe { hues: [number, number, number]; strength: number }

interface Palette extends Record<Mode, Scheme> { value: string; label: string; about: string; /** What its dark side is called, which has colours of its own. */ inDark?: { label: string; about: string }; /** To start someone's own from. */ recipe: Recipe }
/** The first is how it is until someone chooses, with Migraine mode on. */
export const palettes: Palette[] = [
  {
    value: 'espresso', label: 'Espresso', about: 'Warm brown with copper', inDark: { label: 'Dusty pastels', about: 'Powdery colours on charcoal' }, recipe: { hues: [55, 25, 90], strength: 0.7 },
    dark: { page: '#222127', surface: '#2D2C33', ink: '#EEECEF', muted: '#BCB8C2', accent: '#E9DCC6', on: '#262019', kind: 'soft', spaces: inSpaces('#C0B6E4', '#9BC5DB', '#E8ACAD', '#D0BB96', '#A4C7B7', '#DBAFC7', '#A9BFE5', '#BFBCC4'), depth: { me: 0.77, us: 0.74, household: 0.68, money: 0.67 } },
    light: { page: '#F8F4EF', surface: '#FFFFFF', ink: '#2B1F18', muted: '#66564B', accent: '#8E4F28', on: '#FFFFFF', spaces: inSpaces('#7446B4', '#0E7972', '#C03D14', '#946800', '#4F7D10', '#2F62BC', '#B2356A', '#70635A') },
  },
  {
    value: 'confetti', label: 'Confetti', about: 'Playful: every space in a bright colour of its own', recipe: { hues: [285, 235, 28], strength: 1.1 },
    dark: { page: '#0E0C17', surface: '#1B1828', ink: '#F7F5FC', muted: '#ABA5BF', accent: '#A99BFF', on: '#17112E', bold: true, spaces: inSpaces('#7468F0', '#2394C4', '#DD5546', '#C47A1A', '#1F9F6E', '#B546BE', '#958B1C', '#64748F') },
    light: { page: '#F6F4FD', surface: '#FFFFFF', ink: '#211B36', muted: '#5C5573', accent: '#5B49D6', on: '#FFFFFF', bold: true, spaces: inSpaces('#5F50DC', '#0F78A6', '#C8412F', '#9A5A08', '#0F7F55', '#A033AA', '#716A0C', '#566580') },
  },
  {
    value: 'forest', label: 'Forest', about: 'Deep green with cream', inDark: { label: 'Colour lines', about: 'Nearly black, with thin lines of colour' }, recipe: { hues: [155, 85, 35], strength: 0.8 },
    dark: { page: '#121215', surface: '#1B1B1F', ink: '#F1F0F3', muted: '#A3A1AA', accent: '#F1EDE6', on: '#17161A', kind: 'lines', spaces: inSpaces('#C3AFFF', '#70CCEE', '#FE9EAD', '#E4B572', '#82D2A8', '#EEA0DC', '#95C0FE', '#BFBBC9') },
    light: { page: '#F1F5EF', surface: '#FFFFFF', ink: '#17271E', muted: '#4B5F54', accent: '#2C6849', on: '#FFFFFF', spaces: inSpaces('#1F7F52', '#A93A6E', '#AD6200', '#6552C4', '#5F7F00', '#BE4326', '#2468A8', '#70675C') },
  },
  {
    value: 'aubergine', label: 'Aubergine', about: 'Deep purple with rose gold', inDark: { label: 'Lavender haze', about: 'Soft purples, light in the middle' }, recipe: { hues: [310, 285, 10], strength: 0.8 },
    dark: { page: '#1C1A24', surface: '#282533', ink: '#F0EDF6', muted: '#ABA5BC', accent: '#CDBDF2', on: '#1D1730', spaces: inSpaces('#B6A6E1', '#C4B4E5', '#CFC0F9', '#C8AADB', '#C2BDEF', '#C7AEE4', '#BFB6E7', '#B9B4C5'), depth: { me: 0.52, us: 0.41, household: 0.305, calendar: 0.376, money: 0.447, kids: 0.483, business: 0.34, tax: 0.33 } },
    light: { page: '#F8F4F9', surface: '#FFFFFF', ink: '#2A1B35', muted: '#62536B', accent: '#92503F', on: '#FFFFFF', spaces: inSpaces('#6E45BD', '#0C7A72', '#C0471E', '#967000', '#4C7C14', '#B22F7C', '#245FBA', '#72635A') },
  },
];
export type Shine = { backgroundColor: string; borderWidth?: number; borderColor?: string; boxShadow?: string };
/** On a light page cards lie a little above it. On a dark one their own light does that. */
export const lift = '0 3px 12px rgba(30, 24, 36, 0.06)';
/** `strong` is for words and icons, `soft` for what is behind them. `fill` goes behind words in `on`. `solid` and `glaze` are `fill` and `soft` as a style. */
export interface Paint { strong: string; soft: string; fill: string; on: string; solid: Shine; glaze: Shine }
/** `sheet` is for what lies over a page, `deep` for the top of a header, `wash` for its other end and `wave` for a chart. `piece` and `rim` are for something of this space in a drawing of the day, with a drawing in `mark` and words in `word` on it. */
export type Accent = Paint & { area: Area; page: string; sheet: string; deep: string; wash: string; wave: string; piece: string; rim: string; mark: string; word: string; bold: boolean };

export const strengths = [
  { value: 0.3, label: 'Whisper' }, { value: 0.6, label: 'Soft' }, { value: 1, label: 'Full' }, { value: 1.25, label: 'Vivid' },
];

/** Someone's own palette is kept in the palette's name: "own:295,150,255,60". */
export const ownPalette = ({ hues, strength }: Recipe) => `own:${[...hues, strength * 100].map((n) => Math.round(n)).join(',')}`;
export function readOwn(palette: string): Recipe | null {
  const n = /^own:(\d{1,3}),(\d{1,3}),(\d{1,3}),(\d{1,3})$/.exec(palette)?.slice(1).map(Number);
  return n ? { hues: [n[0] % 360, n[1] % 360, n[2] % 360], strength: Math.min(n[3], 150) / 100 } : null;
}
/** The palette someone has. An earlier version had others: whoever had one of those starts with the first. */
export const paletteOf = (palette?: string) => palettes.find((p) => p.value === palette);
export const recipeOf = (palette: string): Recipe => readOwn(palette) ?? (paletteOf(palette) ?? palettes[0]).recipe;

/**
 * `headingLine` and `bodyLine` are line heights. They must not be smaller than the height the font itself asks for
 * (ascent + descent in its hhea table), or Android cuts off the tails of letters such as g.
 */
export const letterings = [
  { value: 'handwritten', label: 'Handwritten', style: 'hand', headingScale: 1.3, bodyScale: 0.97, headingLine: 1.27, bodyLine: 1.42, heading: 'Caveat_700Bold', body: 'ShantellSans_400Regular', strong: 'ShantellSans_600SemiBold' },
  { value: 'notebook', label: 'Notebook', style: 'hand', headingScale: 1.12, bodyScale: 1.1, headingLine: 1.36, bodyLine: 1.42, heading: 'PatrickHand_400Regular', body: 'PatrickHand_400Regular', strong: 'PatrickHand_400Regular' },
  { value: 'marker', label: 'Felt tip', style: 'hand', headingScale: 1.02, bodyScale: 0.97, headingLine: 1.6, bodyLine: 1.6, heading: 'Kalam_700Bold', body: 'Kalam_400Regular', strong: 'Kalam_700Bold' },
  { value: 'comic', label: 'Comic', style: 'hand', headingScale: 1, bodyScale: 0.98, headingLine: 1.27, bodyLine: 1.42, heading: 'Delius_400Regular', body: 'Delius_400Regular', strong: 'Delius_400Regular' },
  { value: 'doodle', label: 'Doodle', style: 'hand', headingScale: 1.22, bodyScale: 0.98, headingLine: 1.22, bodyLine: 1.42, heading: 'GochiHand_400Regular', body: 'Delius_400Regular', strong: 'Delius_400Regular' },
  { value: 'rounded', label: 'Rounded', style: 'friendly', headingScale: 1, bodyScale: 1, headingLine: 1.22, bodyLine: 1.42, heading: 'Fredoka_600SemiBold', body: 'Figtree_400Regular', strong: 'Figtree_600SemiBold' },
  { value: 'soft', label: 'Soft', style: 'friendly', headingScale: 0.97, bodyScale: 1, headingLine: 1.37, bodyLine: 1.42, heading: 'Nunito_800ExtraBold', body: 'Nunito_400Regular', strong: 'Nunito_700Bold' },
  { value: 'bubbly', label: 'Bubbly', style: 'friendly', headingScale: 1.06, bodyScale: 0.97, headingLine: 1.61, bodyLine: 1.42, heading: 'Baloo2_700Bold', body: 'Quicksand_500Medium', strong: 'Quicksand_700Bold' },
  { value: 'airy', label: 'Airy', style: 'friendly', headingScale: 0.97, bodyScale: 0.97, headingLine: 1.26, bodyLine: 1.46, heading: 'Quicksand_700Bold', body: 'Quicksand_500Medium', strong: 'Quicksand_700Bold' },
  { value: 'lexend', label: 'Wide', style: 'easy', headingScale: 0.92, bodyScale: 0.94, headingLine: 1.26, bodyLine: 1.5, heading: 'Lexend_600SemiBold', body: 'Lexend_400Regular', strong: 'Lexend_600SemiBold' },
  { value: 'hyperlegible', label: 'Distinct', style: 'easy', headingScale: 0.98, bodyScale: 1, headingLine: 1.25, bodyLine: 1.46, heading: 'AtkinsonHyperlegible_700Bold', body: 'AtkinsonHyperlegible_400Regular', strong: 'AtkinsonHyperlegible_700Bold' },
  { value: 'andika', label: 'Simple', style: 'easy', headingScale: 0.94, bodyScale: 0.96, headingLine: 1.62, bodyLine: 1.62, heading: 'Andika_700Bold', body: 'Andika_400Regular', strong: 'Andika_700Bold' },
  { value: 'clean', label: 'Clean', style: 'work', headingScale: 0.92, bodyScale: 0.95, headingLine: 1.22, bodyLine: 1.42, heading: 'Inter_700Bold', body: 'Inter_400Regular', strong: 'Inter_600SemiBold' },
  { value: 'modern', label: 'Modern', style: 'work', headingScale: 0.93, bodyScale: 0.96, headingLine: 1.37, bodyLine: 1.42, heading: 'Manrope_700Bold', body: 'Manrope_400Regular', strong: 'Manrope_700Bold' },
  { value: 'studio', label: 'Studio', style: 'work', headingScale: 0.95, bodyScale: 0.97, headingLine: 1.28, bodyLine: 1.42, heading: 'SpaceGrotesk_700Bold', body: 'SpaceGrotesk_400Regular', strong: 'SpaceGrotesk_700Bold' },
  { value: 'classic', label: 'Classic', style: 'work', headingScale: 0.96, bodyScale: 1.02, headingLine: 1.29, bodyLine: 1.43, heading: 'Lora_600SemiBold', body: 'SourceSans3_400Regular', strong: 'SourceSans3_600SemiBold' },
  { value: 'elegant', label: 'Elegant', style: 'work', headingScale: 0.95, bodyScale: 1.02, headingLine: 1.34, bodyLine: 1.43, heading: 'PlayfairDisplay_700Bold', body: 'SourceSans3_400Regular', strong: 'SourceSans3_600SemiBold' },
  { value: 'typewriter', label: 'Typewriter', style: 'work', headingScale: 0.93, bodyScale: 0.95, headingLine: 1.2, bodyLine: 1.42, heading: 'CourierPrime_700Bold', body: 'CourierPrime_400Regular', strong: 'CourierPrime_700Bold' },
];
export type Lettering = (typeof letterings)[number];

/** Choices about shape and space, for the whole app. */
export const styleOptions = {
  mode: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }],
  tabs: [{ value: 'home', label: 'Home in the middle' }, { value: 'all', label: 'All tabs' }, { value: 'grouped', label: 'Grouped' }, { value: 'left', label: 'Left side' }, { value: 'right', label: 'Right side' }, { value: 'menu', label: 'Menu' }],
  start: [{ value: 'picture', label: 'Your day and every space' }, { value: 'cards', label: 'Your own cards' }],
  header: [{ value: 'waves', label: 'Moving waves' }, { value: 'still', label: 'Still waves' }, { value: 'straight', label: 'Straight' }, { value: 'light', label: 'No colour' }],
  cards: [{ value: 'colour', label: 'Coloured' }, { value: 'white', label: 'Plain' }, { value: 'outline', label: 'Outlined' }],
  corners: [{ value: 'square', label: 'Square' }, { value: 'soft', label: 'Soft' }, { value: 'round', label: 'Round' }, { value: 'extra', label: 'Extra round' }],
  spacing: [{ value: 'compact', label: 'Compact' }, { value: 'normal', label: 'Normal' }, { value: 'roomy', label: 'Roomy' }],
  text: [{ value: 'small', label: 'Smaller' }, { value: 'normal', label: 'Normal' }, { value: 'big', label: 'Bigger' }, { value: 'huge', label: 'Biggest' }],
} as const;
type Options = typeof styleOptions;
export type Style = { [K in keyof Options]?: Options[K][number]['value'] } & {
  /** Lettering for titles, if it differs from the text. */
  titles?: string;
  /** Everything greyish and still, for a migraine. */
  migraine?: boolean;
  /** Whose day they look at. Everybody's, unless they chose. */
  day?: 'me' | 'partner';
  /** Whether they had the walk through the app. */
  toured?: boolean;
  /** When someone sleeps, and whether Flow starts the day with them. */
  sleep?: Record<'week' | 'end', { bed: string; up: string }>; morning?: 'off';
  /** What they don't enjoy doing, so that something nice comes with it. Theirs alone. */
  dull?: string[];
  /** The order of the tabs, if someone changed it. */
  tabOrder?: Area[];
  /** How this person looks at the calendar, also on its `card` and in the `menu`, and what they leave out of it. */
  calendar?: { view?: 'week' | 'month' | 'year' | 'pictures'; card?: 'week' | 'month' | 'pictures'; menu?: 'week' | 'month' | 'pictures'; /** Which drawing of two weeks. */ picture?: 'road' | 'wheel' | 'wall'; hidden?: string[] };
  /** The same for the calendar of the businesses. */
  work?: { view?: 'week' | 'month' | 'year' | 'pictures'; card?: 'week' | 'month' | 'pictures'; picture?: 'road' | 'wheel' | 'wall'; hidden?: string[] };
  /** How Home is laid out. */
  top?: 'honeycomb' | 'horizon' | 'tiles' | 'now' | 'rings';
  /** Which parts of life are left out of the day on Home. */
  rings?: Area[];
  /** Whether the businesses have a ring of their own on the clock, next to their cell. */
  workRing?: boolean;
  /** Which clock they look at, and whether they shop from a list or from the fridge. */
  clock?: 'analog' | 'digital' | 'sand' | 'cuckoo'; shop?: 'list' | 'fridge';
  /** Whether tabs have their name under the icon. They do unless this is false. */
  tabNames?: boolean;
  /** Whether Flow's button is away, and what Flow may look at if someone chose. */
  flow?: { off?: boolean; looks?: string[]; /** What Flow may use as a business consultant. */ consult?: string[] };
};

export const standardStyle = { mode: 'dark', tabs: 'home', start: 'picture', header: 'light', cards: 'colour', corners: 'round', spacing: 'normal', text: 'normal' } as const;

/** Where the tabs are. Earlier versions saved `bottom` for what was the usual place then, which now is the one with Home in the middle. */
export const placeOf = (style: Style) => styleOptions.tabs.find((t) => t.value === style.tabs)?.value ?? standardStyle.tabs;

const cornerSizes = { round: 22, extra: 32, soft: 12, square: 3 };
const spacings = { normal: { gap: 12, pad: 12, page: 16 }, roomy: { gap: 18, pad: 18, page: 22 }, compact: { gap: 7, pad: 9, page: 10 } };
const textSizes = { normal: 1, small: 0.92, big: 1.1, huge: 1.22 };

/** Part of the free plan, with every palette. Other lettering, and what someone makes themselves, belongs to Premium, see docs/PLANS.md. Nothing is locked yet. */
export const included = { lettering: 'handwritten', work: 'clean' };

// In OKLCH another hue keeps the perceived lightness, and with it the contrast.
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function toOklch(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, chroma: Math.hypot(A, B), hue: Math.atan2(B, A) };
}

function fromOklch(L: number, vivid: number, hue: number) {
  const at = (chroma: number) => {
    const [a2, b2] = [chroma * Math.cos(hue), chroma * Math.sin(hue)];
    const [l2, m2, s2] = [
      L + 0.3963377774 * a2 + 0.2158037573 * b2, L - 0.1055613458 * a2 - 0.0638541728 * b2, L - 0.0894841775 * a2 - 1.291485548 * b2,
    ].map((n) => n ** 3);
    return [
      4.0767416621 * l2 - 3.3077115913 * m2 + 0.2309699292 * s2,
      -1.2684380046 * l2 + 2.6097574011 * m2 - 0.3413193965 * s2,
      -0.0041960863 * l2 - 0.7034186147 * m2 + 1.707614701 * s2,
    ];
  };
  // Some hues can't be this vivid on a screen: soften until they fit.
  let chroma = vivid;
  while (chroma > 0.001 && at(chroma).some((c) => c < -0.0005 || c > 1.0005)) chroma *= 0.97;
  return `#${at(chroma).map((c) => Math.round(255 * toGamma(Math.min(1, Math.max(0, c)))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** A colour with another hue and strength, but as light or dark as before. */
export const paint = (hex: string, hue: number, strength: number) => {
  const { L, chroma } = toOklch(hex);
  return fromOklch(L, chroma * strength, (hue * Math.PI) / 180);
};

/** The hue of a colour code such as #4F7CAC, or null if it isn't one. Greys have none either. */
export function hueOf(code: string): number | null {
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(code.trim())?.[1];
  if (!hex) return null;
  const { chroma, hue } = toOklch(`#${hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex}`);
  return chroma < 0.02 ? null : Math.round((hue * 180) / Math.PI + 360) % 360;
}

const apart = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
/** The hue of every space in someone's own palette. Three have the colours of the recipe, as far as those differ, and the others lie as far from all of them as they can. */
function huesOf([first, second, third]: Recipe['hues']): Record<Space, number> {
  const chosen: Partial<Record<Space, number>> = { household: first };
  const used = () => Object.values(chosen) as number[];
  for (const [area, hue] of [['calendar', second], ['us', third]] as const) if (used().every((h) => apart(h, hue) >= 28)) chosen[area] = hue;
  for (const area of ['calendar', 'us', 'money', 'me', 'kids', 'business', 'tax'] as const) {
    chosen[area] ??= Array.from({ length: 72 }, (_, i) => i * 5).reduce((best, hue) => (Math.min(...used().map((h) => apart(h, hue))) > Math.min(...used().map((h) => apart(h, best))) ? hue : best), 0);
  }
  return chosen as Record<Space, number>;
}
/** Quiet greys, for whatever colours someone picks. */
const plain: Record<Mode, Pick<Scheme, 'page' | 'surface' | 'ink' | 'muted' | 'on'>> = {
  dark: { page: '#161618', surface: '#212124', ink: '#F2F2F3', muted: '#A3A3AA', on: '#17141D' },
  light: { page: '#F3F3F5', surface: '#FFFFFF', ink: '#1B1B1F', muted: '#57575F', on: '#FFFFFF' },
};
/** Someone's own colours. */
function schemeOf({ hues, strength }: Recipe, mode: Mode): Scheme {
  const [L, own] = mode === 'dark' ? [0.75, 0.115] : [0.47, 0.15];
  const spaces = Object.fromEntries(Object.entries(huesOf(hues)).map(([area, hue]) => [area, fromOklch(L, own * 0.85 * Math.max(0.5, strength), (hue * Math.PI) / 180)]));
  return { ...plain[mode], accent: fromOklch(L, own * strength, (hues[0] * Math.PI) / 180), spaces: spaces as Record<Space, string> };
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const luminance = (hex: string) => channels(hex).map((c) => toLinear(c / 255)).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0);
/** How well two colours stand apart: 4.5 is enough for text. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** How different two colours look. From 0.08 on nobody mixes them up. */
export function difference(a: string, b: string) {
  const [p, q] = [toOklch(a), toOklch(b)];
  return Math.hypot(p.L - q.L, p.chroma * Math.cos(p.hue) - q.chroma * Math.cos(q.hue), p.chroma * Math.sin(p.hue) - q.chroma * Math.sin(q.hue));
}
/** The same colour, made lighter or darker. */
const at = (hex: string, L: number, vivid = 1) => { const { chroma, hue } = toOklch(hex); return fromOklch(L, chroma * vivid, hue); };
const nudge = (hex: string, step: number, enough: (hex: string) => boolean) => {
  let { L } = toOklch(hex);
  let result = hex;
  while (!enough(result) && L > 0.05 && L < 0.98) { L += step; result = at(hex, L); }
  return result;
};
/** A colour of someone's calendar or list, light enough to stand out on any dark card. */
export const onBackground = (hex: string, mode: Mode) => (mode === 'dark' ? nudge(hex, 0.02, (c) => contrast(c, paletteOf('espresso')!.dark.surface) >= 5) : hex);

/** Somewhere between two colours, as if one lies over the other. */
export const over = (under: string, top: string, share: number) => { const [a, b] = [channels(under), channels(top)]; return `#${a.map((c, i) => Math.round(c + (b[i] - c) * share).toString(16).padStart(2, '0')).join('')}`.toUpperCase(); };

/** For a migraine: greyish, with little colour, nothing white, nothing black and no more contrast than reading needs. */
function calmed({ page, surface, accent, spaces, depth, kind }: Scheme, mode: Mode): Scheme {
  const dark = mode === 'dark';
  const grey = (hex: string, L: number) => fromOklch(L, 0.012, toOklch(hex).hue);
  const [quietPage, quietSurface] = dark ? [grey(page, 0.27), grey(page, 0.315)] : [grey(page, 0.76), grey(surface === '#FFFFFF' ? page : surface, 0.805)];
  const step = dark ? 0.01 : -0.01;
  const faded = (hex: string) => at(hex, dark ? 0.68 : 0.44, dark ? 0.6 : 0.5);
  return {
    // With so little colour left, how dark they are tells the spaces apart.
    kind, depth: kind === 'soft' ? Object.fromEntries((Object.keys(spaces) as Space[]).map((area) => [area, (depth?.[area] ?? 0.73) - 0.07])) : depth, page: quietPage, surface: quietSurface, ink: grey(page, dark ? 0.83 : 0.27), muted: nudge(grey(page, dark ? 0.7 : 0.4), step, (c) => contrast(c, quietSurface) >= 4.6 && contrast(c, quietPage) >= 4.6),
    accent: at(accent, dark ? 0.7 : 0.4, 0.5), on: grey(page, dark ? 0.2 : 0.86), spaces: Object.fromEntries(Object.entries(spaces).map(([area, color]) => [area, faded(color)])) as Record<Space, string>,
  };
}

const kept = new Map<string, ReturnType<typeof paintAll>>();
/** Everything that follows from a palette. It is made once, because the style sheets are kept by it. */
function paintsOf(palette: string, mode: Mode, calm: boolean) {
  const key = `${palette} ${mode} ${calm}`;
  let paints = kept.get(key);
  if (!paints) {
    const own = readOwn(palette);
    if (kept.size > 40) kept.clear();
    const scheme = own ? schemeOf(own, mode) : paletteOf(palette)![mode];
    kept.set(key, paints = calm ? paintAll(calmed(scheme, mode), mode, '#DDD9D3') : paintAll(scheme, mode));
  }
  return paints;
}

function paintAll({ page, surface, ink, muted, accent, on, spaces, bold, depth, kind }: Scheme, mode: Mode, white = '#FFFFFF') {
  const dark = mode === 'dark';
  const colors: Colors = dark ? {
    knob: white, surface, ink, muted, line: 'rgba(255, 255, 255, 0.1)', danger: '#FF9F95', dangerSoft: over(surface, '#E5342C', 0.2), well: 'rgba(255, 255, 255, 0.07)', off: over(surface, ink, 0.24), shade: 'rgba(0, 0, 0, 0.6)',
  } : {
    knob: white, surface, ink, muted, line: `${ink}20`, danger: '#A31F18', dangerSoft: '#FCE4E1', well: 'rgba(255, 255, 255, 0.75)', off: muted, shade: `${ink}73`,
  };
  if (white !== '#FFFFFF') Object.assign(colors, dark ? { danger: '#E3A79F' } : { dangerSoft: over(surface, '#A31F18', 0.14), danger: '#6E1A14', well: 'rgba(255, 255, 255, 0.16)' });
  const step = dark ? 0.01 : -0.01;
  const readable = (color: string, ...behind: string[]) => nudge(color, step, (c) => behind.every((b) => contrast(c, b) >= 4.7));
  const sheet = dark ? over(page, surface, 0.6) : page;
  const words = (color: string) => { const soft = over(surface, color, (dark ? 0.13 : 0.11) * (bold ? 1.5 : 1)); return { soft, strong: readable(color, soft, surface, page) }; };
  const glaze = (soft: string): Shine => ({ backgroundColor: soft, borderWidth: 1, borderColor: colors.line, ...(dark ? null : { boxShadow: lift }) });
  /** Somebody's bubble, a tag or a day: white words on the colour itself. */
  const paint = (color: string): Paint => {
    const fill = nudge(dark ? over(page, color, 0.55) : color, -0.01, (c) => contrast(c, white) >= 4.7);
    const { soft, strong } = words(color);
    return { soft, strong, fill, on: white, solid: { backgroundColor: fill }, glaze: glaze(soft) };
  };
  /** Matt, but strong enough to tell one space from the next, with words that can be read on it. */
  const quiet = (area: Area, color: string) => {
    if (kind === 'soft') return { piece: at(color, depth?.[area as Space] ?? 0.73), rim: at(color, depth?.[area as Space] ?? 0.73), mark: at(color, 0.33, 1.3), word: '#141218', bold: false };
    if (kind === 'lines') return { piece: at(color, 0.255, 0.2), rim: at(color, 0.72), mark: color, word: ink, bold: false };
    // On a dark page deep and full, like dyed cloth: halfway is muddy, and light is a lot of light at once.
    const base = dark ? at(color, depth?.[area as Space] ?? 0.42, 0.9) : over(page, color, 0.46);
    const piece = nudge(dark ? base : at(base, toOklch(base).L, 1.3), -step, (c) => contrast(c, ink) >= 4.9);
    return { piece, rim: dark ? at(color, (depth?.[area as Space] ?? 0.44) + 0.1, 0.85) : over(page, color, 0.8), mark: nudge(color, step, (c) => contrast(c, piece) >= 4), word: ink, bold: false };
  };
  const space = (area: Area, color: string): Accent => {
    const { soft, strong } = words(color);
    return {
      area, soft, strong, fill: accent, on, solid: { backgroundColor: accent }, glaze: glaze(soft), page, sheet,
      deep: dark ? over(page, color, 0.2) : strong, wash: dark ? over(page, color, 0.3) : strong, wave: dark ? over(page, color, 0.72) : over(surface, color, 0.8),
      ...(bold ? { piece: nudge(area === 'home' ? over(page, color, dark ? 0.42 : 1) : color, -0.01, (c) => contrast(c, white) >= 4.7), rim: over(page, color, dark ? 0.9 : 1), mark: white, word: white, bold }
        : area === 'home' && dark && kind !== 'soft' ? { piece: over(page, ink, 0.17), rim: over(page, ink, 0.3), mark: accent, word: ink, bold: false } : quiet(area, color)),
    };
  };
  const tones = Object.keys(toneOf) as Tone[];
  const own = Object.fromEntries(tones.map((t) => [t, paint(spaces[toneOf[t]])])) as Record<Tone, Paint>;
  return {
    colors, mode,
    accents: { home: space('home', accent), ...Object.fromEntries((Object.keys(spaces) as Space[]).map((a) => [a, space(a, spaces[a])])) } as Record<Area, Accent>,
    tones: own,
    /** One bubble is light and the other dark, so the two of you are easy to tell apart. */
    people: [{ background: accent, text: on }, { background: dark ? over(surface, ink, 0.2) : over(page, ink, 0.14), text: ink }],
    /** Parts of a chart, in drawing order. They differ in lightness as well as hue; `faded` is for slices that are not selected. */
    planColors: Object.fromEntries(Object.entries({ done: accent, todo: over(surface, accent, 0.38), today: over(accent, ink, 0.6), overdue: over(surface, muted, 0.75) }).map(([k, fill]) => [k, { fill, faded: over(surface, fill, 0.3) }])) as Record<'done' | 'todo' | 'today' | 'overdue', { fill: string; faded: string }>,
  };
}

export interface LookSettings { palette?: string; lettering?: string; work_lettering?: string; style?: Style }

/** The palette and the shapes that go with it. Whoever had a palette from an earlier version starts afresh, also with the shapes: those were made for it. */
export function settled(palette: string | undefined, style: Style): { palette: string; style: Style } {
  // It took the place of the grey one.
  if (palette === 'graphite') return { palette: 'forest', style };
  if (palette && (paletteOf(palette) || readOwn(palette))) return { palette, style };
  const { header: _header, cards: _cards, corners: _corners, spacing: _spacing, ...rest } = style;
  return { palette: palettes[0].value, style: { ...rest, migraine: rest.migraine ?? true } };
}

/** One person's version of the app. Unknown names, from a newer version perhaps, fall back to the defaults. */
export function makeLook({ palette: asked, lettering = 'handwritten', work_lettering = 'clean', style: given = {} }: LookSettings = {}) {
  const { palette, style } = settled(asked, given);
  const calm = Boolean(style.migraine);
  const paints = paintsOf(palette, style.mode === 'light' ? 'light' : 'dark', calm);
  const size = textSizes[style.text!] ?? textSizes[standardStyle.text];
  const find = (value?: string) => letterings.find((l) => l.value === value);
  const letters = (text: Lettering, titles: Lettering = text): Lettering => ({
    ...text, heading: titles.heading, headingLine: titles.headingLine, headingScale: titles.headingScale * size, bodyScale: text.bodyScale * size,
  });
  return {
    ...paints,
    /** For a migraine: greyish colours, and nothing that keeps moving or glowing. */
    calm,
    lettering: letters(find(lettering) ?? letterings[0], find(style.titles)),
    /** For the business spaces. */
    workLettering: letters(find(work_lettering) ?? find('clean')!),
    textSize: size,
    corner: cornerSizes[style.corners!] ?? cornerSizes[standardStyle.corners],
    ...(spacings[style.spacing!] ?? spacings[standardStyle.spacing]),
    cards: style.cards ?? standardStyle.cards,
    tabs: placeOf(style),
    /** What Home looks like. */
    start: style.start === 'cards' ? 'cards' as const : standardStyle.start,
    tabNames: style.tabNames ?? true,
    header: style.header ?? standardStyle.header,
  };
}
export type Look = ReturnType<typeof makeLook>;
