/** The same in every palette. */
export const colors = {
  surface: '#FFFFFF',
  ink: '#231A3A',
  muted: '#544E6A',
  line: 'rgba(35, 26, 58, 0.15)',
  danger: '#B3261E',
  dangerSoft: '#FCE4E1',
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36 };
export const radius = { s: 12, m: 22, pill: 999 };

export type Area = 'home' | 'household' | 'us' | 'money' | 'me' | 'business' | 'tax';

/** Everything that takes its colour from the palette, in the original purple. Other palettes turn the hue. */
const base = {
  /** Each area has its own shade, so you always know whether you are in shared or private space. */
  accents: {
    home: { area: 'home' as Area, strong: '#6C39BD', soft: '#E6D9FC', page: '#FAF6FF', wave: '#9A6CE2' },
    household: { area: 'household' as Area, strong: '#5044B4', soft: '#D8D5FD', page: '#F7F6FF', wave: '#7F74DB' },
    us: { area: 'us' as Area, strong: '#6E2F80', soft: '#E8D0F1', page: '#FBF6FD', wave: '#9455A7' },
    money: { area: 'money' as Area, strong: '#733FA0', soft: '#EFE1FD', page: '#FCF8FF', wave: '#A070CB' },
    me: { area: 'me' as Area, strong: '#51409F', soft: '#D9D1F8', page: '#F7F5FF', wave: '#7763C8' },
    business: { area: 'business' as Area, strong: '#451A5E', soft: '#D9C7EC', page: '#FAF6FD', wave: '#6F4489' },
    tax: { area: 'tax' as Area, strong: '#592A85', soft: '#E1D2F4', page: '#FAF6FE', wave: '#8454B3' },
  },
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
export type Accent = (typeof base.accents)[Area];
export type Tone = keyof typeof base.tones;

export const palettes = [
  { value: 'purple', label: 'Purple', turn: 0 },
  { value: 'ocean', label: 'Ocean', turn: -58 },
  { value: 'forest', label: 'Forest', turn: -140 },
  { value: 'sunset', label: 'Sunset', turn: 95 },
];

export const letterings = [
  { value: 'handwritten', label: 'Handwritten', style: 'hand', headingScale: 1.3, bodyScale: 0.97, heading: 'Caveat_700Bold', body: 'ShantellSans_400Regular', strong: 'ShantellSans_600SemiBold' },
  { value: 'notebook', label: 'Notebook', style: 'hand', headingScale: 1.12, bodyScale: 1.1, heading: 'PatrickHand_400Regular', body: 'PatrickHand_400Regular', strong: 'PatrickHand_400Regular' },
  { value: 'marker', label: 'Felt tip', style: 'hand', headingScale: 1.02, bodyScale: 0.97, heading: 'Kalam_700Bold', body: 'Kalam_400Regular', strong: 'Kalam_700Bold' },
  { value: 'rounded', label: 'Rounded', style: 'friendly', headingScale: 1, bodyScale: 1, heading: 'Fredoka_600SemiBold', body: 'Figtree_400Regular', strong: 'Figtree_600SemiBold' },
  { value: 'soft', label: 'Soft', style: 'friendly', headingScale: 0.97, bodyScale: 1, heading: 'Nunito_800ExtraBold', body: 'Nunito_400Regular', strong: 'Nunito_700Bold' },
  { value: 'clean', label: 'Clean', style: 'work', headingScale: 0.92, bodyScale: 0.95, heading: 'Inter_700Bold', body: 'Inter_400Regular', strong: 'Inter_600SemiBold' },
  { value: 'modern', label: 'Modern', style: 'work', headingScale: 0.93, bodyScale: 0.96, heading: 'Manrope_700Bold', body: 'Manrope_400Regular', strong: 'Manrope_700Bold' },
  { value: 'classic', label: 'Classic', style: 'work', headingScale: 0.96, bodyScale: 1.02, heading: 'Lora_600SemiBold', body: 'SourceSans3_400Regular', strong: 'SourceSans3_600SemiBold' },
  { value: 'typewriter', label: 'Typewriter', style: 'work', headingScale: 0.93, bodyScale: 0.95, heading: 'CourierPrime_700Bold', body: 'CourierPrime_400Regular', strong: 'CourierPrime_700Bold' },
];
export type Lettering = (typeof letterings)[number];

// Turning the hue in OKLCH keeps the perceived lightness, and with it the contrast.
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export function turnHue(hex: string, degrees: number): string {
  if (!degrees) return hex;
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const hue = Math.atan2(B, A) + (degrees * Math.PI) / 180;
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
  let chroma = Math.hypot(A, B);
  while (chroma > 0.001 && at(chroma).some((c) => c < -0.0005 || c > 1.0005)) chroma *= 0.97;
  return `#${at(chroma).map((c) => Math.round(255 * toGamma(Math.min(1, Math.max(0, c)))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function turnAll<T>(value: T, degrees: number): T {
  if (typeof value === 'string') return (value.startsWith('#') ? turnHue(value, degrees) : value) as T;
  if (Array.isArray(value)) return value.map((v) => turnAll(v, degrees)) as T;
  return Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, turnAll(v, degrees)])) as T;
}

/** One person's version of the app. Unknown names, from a newer version perhaps, fall back to the defaults. */
export function makeLook(palette = 'purple', lettering = 'handwritten', backgrounds: Partial<Record<Area, string>> = {}, workLettering = 'clean') {
  const turn = palettes.find((p) => p.value === palette)?.turn ?? 0;
  const letters = (value: string, otherwise: string) => (letterings.find((l) => l.value === value) ?? letterings.find((l) => l.value === otherwise))!;
  return { ...turnAll(base, turn), lettering: letters(lettering, 'handwritten'), /** For the business spaces. */ workLettering: letters(workLettering, 'clean'), backgrounds };
}
export type Look = ReturnType<typeof makeLook>;
