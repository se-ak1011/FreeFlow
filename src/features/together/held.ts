import { useState } from 'react';

/** Something to remember while a finger moves, that isn't drawn: changing it draws nothing. */
export function useHeld<T>(first: T) {
  const [held] = useState(() => { let now = first; return { get: () => now, set: (next: T) => { now = next; } }; });
  return held;
}
export type Held<T> = ReturnType<typeof useHeld<T>>;
