/** What the kids' space offers grows with a child. */
export const ages = [
  { value: 'little', label: '2 to 5', about: 'Can’t read yet: big pictures, hardly any words, and wishes are chosen from pictures.' },
  { value: 'reading', label: '6 to 8', about: 'Starting to read: pictures with words, they can type a wish, and the shop has bigger prices.' },
  { value: 'older', label: '9 and up', about: 'Reads and writes: more words, their day with times, and paying in pounds and pence.' },
] as const;
export type Age = (typeof ages)[number]['value'];

/** Calm backgrounds, with a lighter one for what lies on them. Nothing is pure white. */
export const backdrops = [
  { value: 'mist', label: 'Mist', page: '#C8D5DB', paper: '#E6EDEF' },
  { value: 'sage', label: 'Sage', page: '#CAD6C4', paper: '#E7EDE3' },
  { value: 'oat', label: 'Oat', page: '#DCD1BF', paper: '#F0E9DD' },
  { value: 'lilac', label: 'Lilac', page: '#D1C9DE', paper: '#EAE5F0' },
] as const;
export const backdropOf = (value: string | undefined) => backdrops.find((b) => b.value === value) ?? backdrops[0];
