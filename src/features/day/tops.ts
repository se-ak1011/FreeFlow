/** How Home is laid out. The first is how it is until someone chooses. */
export const tops = [
  { value: 'horizon', label: 'Horizon', about: 'The next twelve hours as an arc, and under it what comes next by name.' },
  { value: 'tiles', label: 'Tiles', about: 'Everything on a tile. What matters most is the largest.' },
  { value: 'now', label: 'Just now', about: 'One thing at a time, in large letters. The rest is small.' },
  { value: 'rings', label: 'Rings', about: 'A clock with a ring for each part of life, and your spaces around it.' },
] as const;
export type Top = (typeof tops)[number]['value'];
export const topOf = (value?: string): Top => tops.find((t) => t.value === value)?.value ?? 'horizon';
