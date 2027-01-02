/** How Home is laid out. The first is how it is until someone chooses. */
export const tops = [
  { value: 'honeycomb', label: 'Honeycomb', about: 'A clock with three wide rings: you, the two of you and the household. Every space is a cell under it.' },
  { value: 'horizon', label: 'Horizon', about: 'The next twelve hours as an arc, and under it what comes next by name.' },
  { value: 'tiles', label: 'Tiles', about: 'Everything on a tile. What matters most is the largest.' },
  { value: 'now', label: 'Just now', about: 'One thing at a time, in large letters. The rest is small.' },
  { value: 'rings', label: 'Rings', about: 'The clock with three wide rings, and your spaces around it.' },
  { value: 'house', label: 'House', about: 'New, to try out. Home is a house you are in: every cell at the bottom is a room, and what stands there opens what it is about. The fridge and the cupboard open too.' },
  { value: 'together', label: 'Together', about: 'New, to try out. A ring for each of you that is a clock, with what you have next in the middle. Press a ring to see theirs, and pull them apart or push them together.' },
] as const;
/** The ones with a clock that has rings. */
export const hasRings = (top: Top) => top === 'honeycomb' || top === 'rings';
export type Top = (typeof tops)[number]['value'];
export const topOf = (value?: string): Top => tops.find((t) => t.value === value)?.value ?? tops[0].value;
