import { useEffect } from 'react';
import type { Aim } from './sort';

let opener: ((aim: Aim) => void) | null = null;
/** Opens the line that adds anything, from wherever someone is. */
export const openAdd = (aim: Aim) => opener?.(aim);
/** For what shows it. */
export function useAddOpener(open: (aim: Aim) => void) {
  useEffect(() => { opener = open; return () => { opener = null; }; });
}
