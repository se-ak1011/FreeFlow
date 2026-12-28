import { useEffect, useSyncExternalStore } from 'react';
import { useSettings } from '@/features/account/session';
import { isClock, topOf } from '@/features/day/tops';
import { standardStyle } from '@/theme';

/** Home is one picture: the rings with everything around them. */
export function useOnePicture() {
  const { style } = useSettings().settings;
  return isClock(topOf(style.top)) && (style.start ?? standardStyle.start) === 'picture';
}

/** Flow and the sticky notes float on Home, or have a place of their own in its one picture. Then nothing covers anything. */
type Docked = 'flow' | 'sticky';
/** Someone reads something under the picture, so they float again. */
let reading = false;
const listeners = new Set<() => void>();
const openers: Partial<Record<Docked, () => void>> = {};

const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useDocked() {
  const one = useOnePicture();
  const now = useSyncExternalStore(listen, () => reading, () => reading);
  return one && !now;
}
const put = (value: boolean) => { reading = value; listeners.forEach((l) => l()); };
export function useReading(on: boolean) {
  useEffect(() => { put(on); return () => put(false); }, [on]);
}
export const openDocked = (what: Docked) => openers[what]?.();
/** For the buttons themselves: how to open what is behind them. */
export function useOpener(what: Docked, open: () => void) {
  useEffect(() => { openers[what] = open; return () => { delete openers[what]; }; });
}
