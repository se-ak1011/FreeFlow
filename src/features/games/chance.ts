/** Something that gives a number from 0 up to 1, such as Math.random. Tests give their own, so that a game can be made again. */
export type Chance = () => number;

export function shuffled<T>(list: readonly T[], chance: Chance): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(chance() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The same numbers every time for the same start. */
export function seeded(seed: number): Chance {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Level = 'gentle' | 'medium' | 'tricky';
export const levels: { value: Level; label: string }[] = [{ value: 'gentle', label: 'Gentle' }, { value: 'medium', label: 'Medium' }, { value: 'tricky', label: 'Tricky' }];
