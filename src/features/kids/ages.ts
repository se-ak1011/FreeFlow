/** What the kids' space offers grows with a child. */
export const ages = [
  { value: 'little', label: '2 to 5', about: 'Can’t read yet: big pictures, hardly any words, and wishes are chosen from pictures.' },
  { value: 'reading', label: '6 to 8', about: 'Starting to read: pictures with words, they can type a wish, and the shop has bigger prices.' },
  { value: 'older', label: '9 and up', about: 'Reads and writes: more words, their day with times, and paying in pounds and pence.' },
] as const;
export type Age = (typeof ages)[number]['value'];

export interface KidColours {
  dark: boolean;
  page: string; cell: string; ink: string; soft: string;
  /** What was right, and what was chosen. */
  yes: string;
  /** Seven that go together: green, clay, blue, ochre, plum, teal, rose. */
  c: readonly [string, string, string, string, string, string, string];
}
const field: KidColours = { dark: false, page: '#E9E4D9', cell: '#F8F5EE', ink: '#2E3536', soft: '#5F6461', yes: '#D3DFD2', c: ['#5E7F6B', '#B5694A', '#4F7391', '#A98232', '#84607F', '#4E8088', '#9A5F69'] };
const coast: KidColours = { dark: false, page: '#D9E3E6', cell: '#F3F7F7', ink: '#22343D', soft: '#50626A', yes: '#C6DEDC', c: ['#2F7F86', '#C76F58', '#3F6F9E', '#B08A3A', '#6F69A0', '#4C8A6E', '#AE5F7A'] };
const dusk: KidColours = { dark: true, page: '#2A3044', cell: '#353C53', ink: '#F1EFEA', soft: '#B6BBCB', yes: '#46605F', c: ['#9CCBB6', '#EBA98C', '#9BC0E6', '#E5CB8C', '#C9B0E0', '#8FCBD0', '#E7A9BA'] };

/** What the space looks like. Calm: nothing is pure white, and nothing shouts. */
export const backdrops = [
  { value: 'field', label: 'Field guide', colours: field },
  { value: 'evening', label: 'Dark at night', colours: field },
  { value: 'coast', label: 'Coast', colours: coast },
  { value: 'dusk', label: 'Dusk', colours: dusk },
] as const;
/** The colours for a look at a minute of the day. Looks from earlier versions become the first one. */
export function coloursOf(value: string | undefined, minute: number): KidColours {
  if (value === 'evening') return minute >= 18 * 60 || minute < 6 * 60 ? dusk : field;
  return backdrops.find((b) => b.value === value)?.colours ?? field;
}
