import { useEffect } from 'react';
import { useSettings } from '@/features/account/session';
import { standardStyle } from '@/theme';

/** Home is one picture: the day with every space, instead of someone's own cards. */
export function useOnePicture() {
  const { style } = useSettings().settings;
  return (style.start ?? standardStyle.start) !== 'cards';
}

/** Flow and the sticky notes float on Home, or have a place of their own in its one picture. Then nothing covers anything. */
type Docked = 'flow' | 'sticky';
const openers: Partial<Record<Docked, () => void>> = {};

export const useDocked = useOnePicture;
export const openDocked = (what: Docked) => openers[what]?.();
/** For the buttons themselves: how to open what is behind them. */
export function useOpener(what: Docked, open: () => void) {
  useEffect(() => { openers[what] = open; return () => { delete openers[what]; }; });
}
