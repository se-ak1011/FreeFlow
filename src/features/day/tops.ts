/** What can be at the top of Home: the next twelve hours, today, or two weeks. The first is how it is until someone chooses. */
export const tops = [
  { value: 'ring', label: 'One ring', about: 'The next twelve hours as one ring. What’s next is in the middle, and so is whatever you touch.' },
  { value: 'rings', label: 'Four rings', about: 'A clock with a ring for each part of life. What’s next lies at its time.' },
  { value: 'arch', label: 'Arch', about: 'Today from morning to night, with the sun or the moon where you are now.' },
  { value: 'road', label: 'Road', about: 'The next two weeks along a road.' },
  { value: 'wheel', label: 'Wheel', about: 'The next two weeks around a wheel.' },
  { value: 'wall', label: 'Wall', about: 'The next two weeks side by side.' },
] as const;
export type Top = (typeof tops)[number]['value'];
export const topOf = (value?: string): Top => tops.find((t) => t.value === value)?.value ?? 'ring';
/** The clocks, which can have every space around them. */
export const isClock = (top: Top) => top === 'ring' || top === 'rings';
