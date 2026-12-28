/** The same in every palette, on a light and on a black background. */
export const plain = {
  light: {
    surface: '#FFFFFF', ink: '#1C1330', muted: '#544E6A', line: 'rgba(52, 28, 100, 0.13)', danger: '#A31F18', dangerSoft: '#FCE4E1',
    /** A box to type in, on a coloured card. */
    well: 'rgba(255, 255, 255, 0.75)',
    /** A switch that is off. */
    off: '#544E6A',
    shade: 'rgba(35, 26, 58, 0.45)',
  },
  dark: {
    surface: '#17131F', ink: '#F6F2FC', muted: '#B9B1CA', line: 'rgba(255, 255, 255, 0.16)', danger: '#FF9A90', dangerSoft: '#3A1614',
    well: 'rgba(255, 255, 255, 0.08)', off: '#4C465C', shade: 'rgba(0, 0, 0, 0.65)',
  },
};
export type Colors = typeof plain.light;
export type Mode = keyof typeof plain;

/** How urgent something is. `strong` is readable as text on cards, `fill` is for dots. */
export const urgencies = [
  { value: 'green', fill: '#35B45E', label: 'All good', icon: 'check-circle', dark: { strong: '#6FD08C', soft: '#12301D' }, light: { strong: '#1D6B37', soft: '#DDF3E3' } },
  { value: 'orange', fill: '#F0913A', label: 'Worth a look', icon: 'eye', dark: { strong: '#FFB057', soft: '#3A2609' }, light: { strong: '#8A4B00', soft: '#FFE9CC' } },
  { value: 'red', fill: '#E5342C', label: 'Urgent', icon: 'alert-circle', dark: { strong: '#FF8B80', soft: '#451511' }, light: { strong: '#A31F18', soft: '#FCE0DD' } },
] as const;
export type Urgency = (typeof urgencies)[number]['value'];

/** The light on what can't wait: warm gold, that stands out among the purples without sounding an alarm. The card itself has `line` and `halo`, what it is about inside the card the lighter `inner` and `tint`. */
export const glow = {
  dark: { line: '#FFC94D', halo: '0 0 18px rgba(255, 201, 77, 0.5)', inner: 'rgba(255, 233, 176, 0.55)', tint: 'rgba(255, 226, 150, 0.14)' },
  light: { line: '#D99A00', halo: '0 0 18px rgba(217, 154, 0, 0.5)', inner: 'rgba(217, 154, 0, 0.45)', tint: 'rgba(255, 209, 92, 0.32)' },
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36 };
export const radius = { s: 12, m: 22, pill: 999 };

export type Area = 'home' | 'household' | 'us' | 'money' | 'me' | 'calendar' | 'business' | 'tax' | 'kids';

/** Everything that takes its colour from the palette, in the original purple on a light background. Other palettes turn the hue. */
const pastel = {
  /** For cards and rows. `strong` is readable as text on `soft` and behind white icons. */
  tones: {
    violet: { strong: '#6C39BD', soft: '#E6D9FC' },
    lilac: { strong: '#733FA0', soft: '#EFE1FD' },
    periwinkle: { strong: '#5044B4', soft: '#D8D5FD' },
    aubergine: { strong: '#451A5E', soft: '#D9C7EC' },
    plum: { strong: '#6E2F80', soft: '#E8D0F1' },
    indigo: { strong: '#51409F', soft: '#D9D1F8' },
  },
  /** One bubble is light and the other dark, so the two of you are easy to tell apart. */
  people: [{ background: '#DCC8FF', text: '#451A5E' }, { background: '#5F4BC9', text: '#FFFFFF' }],
  /** Parts of a chart, in drawing order. They differ in lightness as well as hue; `faded` is for slices that are not selected. */
  planColors: {
    done: { fill: '#9A5CE0', faded: '#EADDF9' },
    todo: { fill: '#D3C2F8', faded: '#F3EDFD' },
    today: { fill: '#5A48C8', faded: '#D7D2F3' },
    overdue: { fill: '#451A5E', faded: '#D3C8DA' },
  },
};
type Accents = { [A in Area]: { area: Area; strong: string; soft: string; page: string; wave: string } };
type Paints = typeof pastel;

/** Every space has a colour of its own, so that you see at once what something belongs to. `hue` and `light` are for the original purple. */
const spaces: Record<Area, { hue: number; vivid: number; light: number }> = {
  home: { hue: 304, vivid: 1.05, light: 0.55 }, household: { hue: 304, vivid: 1.05, light: 0.55 }, calendar: { hue: 268, vivid: 1, light: 0.5 },
  us: { hue: 358, vivid: 0.85, light: 0.56 }, money: { hue: 168, vivid: 0.75, light: 0.48 }, me: { hue: 54, vivid: 0.85, light: 0.56 }, kids: { hue: 224, vivid: 0.8, light: 0.57 },
  business: { hue: 328, vivid: 1, light: 0.45 }, tax: { hue: 88, vivid: 0.7, light: 0.5 },
};
const shadesOf = {
  light: { strong: '#6C39BD', soft: '#E6D9FC', page: '#FAF6FF', wave: '#9A6CE2' },
  dark: { strong: '#C3A3FF', soft: '#241640', page: '#000000', wave: '#8E5BEA' },
};

/** The same colours for a black background: light and vivid for words, deep behind white text. None of them glow like neon. */
const night: Paints = {
  tones: {
    violet: { strong: '#C3A3FF', soft: '#241640' },
    lilac: { strong: '#D0A6FF', soft: '#2A1744' },
    periwinkle: { strong: '#A9B0FF', soft: '#1A1C48' },
    aubergine: { strong: '#D3A5EE', soft: '#2C163B' },
    plum: { strong: '#E0A0F2', soft: '#33153D' },
    indigo: { strong: '#B6A8FF', soft: '#1F1947' },
  },
  people: [{ background: '#DCC8FF', text: '#451A5E' }, { background: '#5F4BC9', text: '#FFFFFF' }],
  planColors: {
    done: { fill: '#B07EFB', faded: '#35225A' },
    todo: { fill: '#7650B8', faded: '#251A3D' },
    today: { fill: '#7C8BFF', faded: '#292C5C' },
    overdue: { fill: '#F0C2FF', faded: '#46304F' },
  },
};
export type Shine = { backgroundColor: string; backgroundImage?: string; borderWidth?: number; borderColor?: string; boxShadow?: string };
/** On a light page cards lie a little above it. On black their own light does that. */
export const lift = '0 6px 18px rgba(52, 28, 100, 0.09)';
/** `strong` is for words and icons, `fill` goes behind white text. `solid` and `glaze` are `fill` and `soft` with a bit of shine. */
export interface Paint { strong: string; soft: string; fill: string; solid: Shine; glaze: Shine }
/** `sheet` is for what lies over a page, `deep` for the top of a header and `wash` for its other end. */
export type Accent = Accents[Area] & Paint & { sheet: string; deep: string; wash: string };
export type Tone = keyof typeof pastel.tones;

/** Hue angles for the main, second and third colour, and how strong the colours are. */
export interface Recipe { hues: [number, number, number]; strength: number }

export const palettes: { value: string; label: string; turn?: number; recipe?: Recipe }[] = [
  { value: 'purple', label: 'Purple', turn: 0 },
  { value: 'jewels', label: 'Jewels', recipe: { hues: [298, 195, 258], strength: 1.1 } },
  { value: 'ocean', label: 'Ocean', turn: -58 },
  { value: 'forest', label: 'Forest', turn: -140 },
  { value: 'sunset', label: 'Sunset', turn: 95 },
  { value: 'sage', label: 'Lavender and sage', recipe: { hues: [295, 150, 255], strength: 0.7 } },
  { value: 'galaxy', label: 'Galaxy', recipe: { hues: [280, 325, 235], strength: 1 } },
  { value: 'seaside', label: 'Seaside', recipe: { hues: [225, 75, 190], strength: 0.85 } },
  { value: 'meadow', label: 'Meadow', recipe: { hues: [145, 95, 235], strength: 0.85 } },
  { value: 'autumn', label: 'Autumn', recipe: { hues: [45, 90, 20], strength: 0.9 } },
  { value: 'berries', label: 'Berries', recipe: { hues: [5, 310, 270], strength: 0.75 } },
  { value: 'cocoa', label: 'Cocoa', recipe: { hues: [55, 30, 95], strength: 0.45 } },
  { value: 'storm', label: 'Storm', recipe: { hues: [255, 200, 295], strength: 0.3 } },
];

export const strengths = [
  { value: 0.3, label: 'Whisper' }, { value: 0.6, label: 'Soft' }, { value: 1, label: 'Full' }, { value: 1.25, label: 'Vivid' },
];

/** Someone's own palette is kept in the palette's name: "own:295,150,255,60". */
export const ownPalette = ({ hues, strength }: Recipe) => `own:${[...hues, strength * 100].map((n) => Math.round(n)).join(',')}`;
export function readOwn(palette: string): Recipe | null {
  const n = /^own:(\d{1,3}),(\d{1,3}),(\d{1,3}),(\d{1,3})$/.exec(palette)?.slice(1).map(Number);
  return n ? { hues: [n[0] % 360, n[1] % 360, n[2] % 360], strength: Math.min(n[3], 150) / 100 } : null;
}
/** The palette as a recipe, to start someone's own from. */
export const recipeOf = (palette: string): Recipe => {
  const known = palettes.find((p) => p.value === palette) ?? palettes[0];
  const turned = (hue: number) => (hue + (known.turn ?? 0) + 360) % 360;
  return readOwn(palette) ?? known.recipe ?? { hues: [turned(295), turned(282), turned(318)], strength: 1 };
};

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
  mode: [{ value: 'dark', label: 'Black' }, { value: 'light', label: 'Light' }],
  tabs: [{ value: 'home', label: 'Home in the middle' }, { value: 'all', label: 'All tabs' }, { value: 'grouped', label: 'Grouped' }, { value: 'left', label: 'Left side' }, { value: 'right', label: 'Right side' }, { value: 'menu', label: 'Menu' }],
  start: [{ value: 'picture', label: 'One picture' }, { value: 'lines', label: 'Folded cards' }, { value: 'notes', label: 'Sticky notes' }, { value: 'cards', label: 'Your own mix' }],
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
  /** Which drawing is at the top of Home. */
  top?: 'ring' | 'rings' | 'arch' | 'road' | 'wheel' | 'wall';
  /** Which rings of the clock at the top are away. */
  rings?: Area[];
  /** Pages that someone arranges card by card, instead of a ready-made one. Those have the button for it. */
  mine?: string[];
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

/** Part of the free plan: Dark and Light. Everything else in colours and lettering belongs to Premium, see docs/PLANS.md. Nothing is locked yet. */
export const included = { palette: 'purple', lettering: 'handwritten', work: 'clean' };
const free = { palette: included.palette, lettering: included.lettering };

/** A whole style in one tap. The first two are free. */
export const readyMade: { label: string; about: string; palette: string; lettering: string; style: Style }[] = [
  { label: 'Dark', about: 'Purples on black', ...free, style: {} },
  { label: 'Light', about: 'Purples on pearl', ...free, style: { mode: 'light' } },
  { label: 'Jewels', about: 'Violet, teal and blue on black', palette: 'jewels', lettering: 'modern', style: { header: 'still', corners: 'extra' } },
  { label: 'Cosy', about: 'Warm and roomy', palette: 'cocoa', lettering: 'soft', style: { mode: 'light', header: 'still', corners: 'extra', spacing: 'roomy' } },
  { label: 'Calm', about: 'Quiet, nothing moves', palette: 'storm', lettering: 'lexend', style: { mode: 'light', header: 'light', cards: 'white', corners: 'soft', spacing: 'roomy' } },
  { label: 'Playful', about: 'Doodles and deep colours', palette: 'galaxy', lettering: 'doodle', style: { header: 'waves', corners: 'extra', titles: 'bubbly' } },
  { label: 'Tidy', about: 'More on one screen', palette: 'ocean', lettering: 'clean', style: { mode: 'light', header: 'straight', cards: 'outline', corners: 'soft', spacing: 'compact' } },
  { label: 'Garden', about: 'Fresh and soft', palette: 'sage', lettering: 'comic', style: { mode: 'light', header: 'still' } },
  { label: 'Magazine', about: 'Bold titles, sharp corners', palette: 'autumn', lettering: 'elegant', style: { mode: 'light', header: 'straight', cards: 'white', corners: 'square' } },
];

// Turning the hue in OKLCH keeps the perceived lightness, and with it the contrast.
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

export function turnHue(hex: string, degrees: number): string {
  if (!degrees) return hex;
  const { L, chroma, hue } = toOklch(hex);
  return fromOklch(L, chroma, hue + (degrees * Math.PI) / 180);
}

/** A colour with another hue and strength, but as light or dark as before. */
export const paint = (hex: string, hue: number, strength: number) => {
  const { L, chroma } = toOklch(hex);
  return fromOklch(L, chroma * strength, (hue * Math.PI) / 180);
};

/** Somewhere between two colours, over the shorter way around the wheel. */
export function blend(a: string, b: string, share: number): string {
  const [x, y] = [toOklch(a), toOklch(b)];
  const turn = ((((y.hue - x.hue) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
  const mid = (from: number, to: number) => from + (to - from) * share;
  return fromOklch(mid(x.L, y.L), mid(x.chroma, y.chroma), x.hue + turn * share);
}

/** The hue of a colour code such as #4F7CAC, or null if it isn't one. Greys have none either. */
export function hueOf(code: string): number | null {
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(code.trim())?.[1];
  if (!hex) return null;
  const { chroma, hue } = toOklch(`#${hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex}`);
  return chroma < 0.02 ? null : Math.round((hue * 180) / Math.PI + 360) % 360;
}

function eachColor<T>(value: T, change: (hex: string) => string): T {
  if (typeof value === 'string') return (value.startsWith('#') ? change(value) : value) as T;
  if (Array.isArray(value)) return value.map((v) => eachColor(v, change)) as T;
  return Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, eachColor(v, change)])) as T;
}

/** Which of the three colours of a recipe each thing gets. */
const colourOf: Record<string, 0 | 1 | 2> = {
  violet: 0, periwinkle: 1, plum: 2, lilac: 2, indigo: 1, aubergine: 0,
  done: 0, todo: 2, today: 1, overdue: 0,
};

function mix({ hues, strength }: Recipe, base: Paints): Paints {
  const group = <G extends object>(values: G) =>
    Object.fromEntries(Object.entries(values).map(([k, v]) => [k, eachColor(v, (hex) => paint(hex, hues[colourOf[k]], strength))])) as G;
  return {
    tones: group(base.tones), planColors: group(base.planColors),
    people: base.people.map((p, i) => eachColor(p, (hex) => paint(hex, hues[i], strength))),
  };
}

const apart = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
/** The hue of every space. Three have the colours of the recipe, as far as those differ, and the others lie as far from all of them as they can. */
function huesOf(recipe?: Recipe, turn = 0): Record<Area, number> {
  const areas = Object.keys(spaces) as Area[];
  if (!recipe) return Object.fromEntries(areas.map((a) => [a, (spaces[a].hue + turn + 360) % 360])) as Record<Area, number>;
  const [first, second, third] = recipe.hues;
  const chosen: Partial<Record<Area, number>> = { home: first, household: first };
  const used = () => Object.values(chosen) as number[];
  for (const [area, hue] of [['calendar', second], ['us', third]] as const) if (used().every((h) => apart(h, hue) >= 28)) chosen[area] = hue;
  for (const area of ['calendar', 'us', 'money', 'me', 'kids', 'business', 'tax'] as const) {
    chosen[area] ??= Array.from({ length: 72 }, (_, i) => i * 5).reduce((best, hue) => (Math.min(...used().map((h) => apart(h, hue))) > Math.min(...used().map((h) => apart(h, best))) ? hue : best), 0);
  }
  return chosen as Record<Area, number>;
}
function accentsOf(mode: Mode, recipe?: Recipe, turn?: number): Accents {
  const hues = huesOf(recipe, turn);
  // Even in a quiet palette they have to differ.
  const strength = Math.max(0.5, recipe?.strength ?? 1);
  const shades = shadesOf[mode];
  return Object.fromEntries((Object.keys(spaces) as Area[]).map((area) => {
    const { vivid, light } = spaces[area];
    const of = (hex: string) => paint(hex, hues[area], vivid * strength);
    return [area, {
      area, soft: of(shades.soft), page: of(shades.page),
      strong: mode === 'dark' ? of(shades.strong) : at(of(shades.strong), 0.46 + (light - 0.52) * 0.5), wave: mode === 'dark' ? at(of(shades.wave), light) : of(shades.wave),
    }];
  })) as Accents;
}

const white = '#FFFFFF';
const black = '#000000';
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const luminance = (hex: string) => channels(hex).map((c) => toLinear(c / 255)).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0);
/** How well two colours stand apart: 4.5 is enough for text. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** The same colour, made lighter or darker. */
const at = (hex: string, L: number, vivid = 1) => { const { chroma, hue } = toOklch(hex); return fromOklch(L, chroma * vivid, hue); };
const nudge = (hex: string, step: number, enough: (hex: string) => boolean) => {
  let { L } = toOklch(hex);
  let result = hex;
  while (!enough(result) && L > 0.05 && L < 0.98) { L += step; result = at(hex, L); }
  return result;
};
/** A colour of someone's calendar or list, light enough to stand out on black. */
export const onBackground = (hex: string, mode: Mode) => (mode === 'dark' ? nudge(hex, 0.02, (c) => contrast(c, plain.dark.surface) >= 5) : hex);

/** Light from above: only as bright as white words on it allow. */
export const shineOf = (fill: string) => `linear-gradient(155deg, ${nudge(at(fill, Math.min(0.62, toOklch(fill).L + 0.07)), -0.01, (c) => contrast(c, white) >= 4.5)} 0%, ${fill} 45%, ${at(fill, toOklch(fill).L - 0.08)} 100%)`;
/** A cell on Home: a deep, matt breath of its own colour with a quiet line around it, and no shine. All are as dark as each other, so that together they are one colour wheel. `mark` is that colour for what is drawn or written on it. */
export function gemOf(fill: string, mode: Mode) {
  const dark = mode === 'dark';
  const base = at(fill, dark ? 0.285 : 0.925, dark ? 0.42 : 0.3);
  return { base, rim: at(fill, dark ? 0.52 : 0.66, 0.5), mark: nudge(at(fill, dark ? 0.8 : 0.45, 0.5), dark ? 0.01 : -0.01, (c) => contrast(c, base) >= 5), ink: plain[mode].ink };
}
/** Something on the one ring of the day, just as matt. */
export function pieceOf(fill: string, mode: Mode) {
  const dark = mode === 'dark';
  const own = at(fill, dark ? 0.38 : 0.84, dark ? 0.52 : 0.45);
  return { fill: own, line: at(fill, 0.63, 0.6), ink: dark ? white : at(fill, 0.33, 0.6), mark: nudge(at(fill, dark ? 0.76 : 0.48, 0.58), dark ? 0.01 : -0.01, (c) => contrast(c, dark ? '#111116' : '#E8E5EF') >= 4.6) };
}
/** A ring of the wheel, and what lies on it: the same quiet surface for all, with a breath of its own colour. */
export function jewelOf(fill: string, mode: Mode) {
  const dark = mode === 'dark';
  return { ring: at(fill, dark ? 0.2 : 0.24, 0.16), line: at(fill, 0.62, 0.62), ink: at(fill, 0.82, 0.55), /** On a cell, which is light by day. */ mark: at(fill, dark ? 0.78 : 0.47, dark ? 0.7 : 0.9) };
}
const glazeOf = (soft: string) => `linear-gradient(160deg, ${at(soft, toOklch(soft).L + 0.055, 1.15)} 0%, ${soft} 42%, ${at(soft, toOklch(soft).L - 0.045)} 100%)`;

/** Mother-of-pearl: almost white where the light falls, and the colour itself at the other end. */
const pearlOf = (soft: string) => `linear-gradient(160deg, ${at(soft, 0.985, 0.35)} 0%, ${at(soft, toOklch(soft).L + 0.035, 0.85)} 50%, ${soft} 100%)`;

/** What follows from the colours of a palette. */
function finish({ tones, people, planColors }: Paints, accents: Accents, mode: Mode) {
  const dark = mode === 'dark';
  const fillOf = ({ strong, wave }: { strong: string; wave?: string }) => (dark ? nudge(wave ?? at(strong, 0.6, 1.5), -0.01, (c) => contrast(c, white) >= 6.8) : strong);
  /** A bit of light over buttons, headers and cards. */
  const solid = (fill: string) => ({ backgroundColor: fill, backgroundImage: shineOf(fill) });
  const glaze = (soft: string) => (dark ? { backgroundColor: soft, backgroundImage: glazeOf(soft), borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' } : { backgroundColor: soft, backgroundImage: pearlOf(soft), borderWidth: 1, borderColor: at(soft, toOklch(soft).L - 0.05), boxShadow: lift });
  const each = <V extends { strong: string; soft: string }, R>(values: Record<string, V>, extra: (v: V) => R) =>
    Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { ...v, ...(dark && { strong: nudge(v.strong, 0.01, (c) => contrast(c, at(v.soft, toOklch(v.soft).L + 0.055, 1.15)) >= 5) }), fill: fillOf(v), solid: solid(fillOf(v)), glaze: glaze(v.soft), ...extra(v) }]));
  return {
    accents: each(accents, (a) => ({ page: dark ? black : at(a.page, 0.972, 0.8), sheet: dark ? at(a.soft, 0.17, 0.35) : a.page, deep: dark ? at(fillOf(a), 0.24, 0.6) : a.strong, wash: dark ? at(fillOf(a), 0.36, 0.7) : a.strong })) as Record<Area, Accent>,
    tones: each(tones, () => ({})) as Record<Tone, Paint>,
    people, planColors, mode,
    colors: plain[mode],
  };
}

export interface LookSettings { palette?: string; lettering?: string; work_lettering?: string; style?: Style }

/** One person's version of the app. Unknown names, from a newer version perhaps, fall back to the defaults. */
export function makeLook({ palette = 'purple', lettering = 'handwritten', work_lettering = 'clean', style = {} }: LookSettings = {}) {
  const known = palettes.find((p) => p.value === palette);
  const recipe = readOwn(palette) ?? known?.recipe;
  const mode: Mode = style.mode === 'light' ? 'light' : 'dark';
  const base = mode === 'dark' ? night : pastel;
  const paints = finish(recipe ? mix(recipe, base) : known?.turn ? eachColor(base, (hex) => turnHue(hex, known.turn!)) : base, accentsOf(mode, recipe, known?.turn), mode);
  const size = textSizes[style.text!] ?? textSizes[standardStyle.text];
  const find = (value?: string) => letterings.find((l) => l.value === value);
  const letters = (text: Lettering, titles: Lettering = text): Lettering => ({
    ...text, heading: titles.heading, headingLine: titles.headingLine, headingScale: titles.headingScale * size, bodyScale: text.bodyScale * size,
  });
  return {
    ...paints,
    lettering: letters(find(lettering) ?? letterings[0], find(style.titles)),
    /** For the business spaces. */
    workLettering: letters(find(work_lettering) ?? find('clean')!),
    textSize: size,
    corner: cornerSizes[style.corners!] ?? cornerSizes[standardStyle.corners],
    ...(spacings[style.spacing!] ?? spacings[standardStyle.spacing]),
    cards: style.cards ?? standardStyle.cards,
    tabs: placeOf(style),
    /** What Home looks like. */
    start: style.start ?? standardStyle.start,
    tabNames: style.tabNames ?? true,
    header: style.header ?? standardStyle.header,
  };
}
export type Look = ReturnType<typeof makeLook>;
