import { useEffect } from 'react';
import { useSettings } from '@/features/account/session';
import { homeTop } from '@/features/day/home-top';
import { standardStyle } from '@/theme';

/** Home is one picture: the day with every space, instead of someone's own cards. */
export function useOnePicture() {
  const { style } = useSettings().settings;
  return (style.start ?? standardStyle.start) !== 'cards';
}

/** Home as rings that go together and apart. It has the whole page, so the bar and the buttons that float aren't on it. */
export function useTogether() {
  const [picture, { style }] = [useOnePicture(), useSettings().settings];
  return picture && homeTop(style) === 'together';
}

/** Home as a house with rooms. That has the whole page too. */
export function useHouse() {
  const [picture, { style }] = [useOnePicture(), useSettings().settings];
  return picture && homeTop(style) === 'house';
}
/** Home without the bar and what floats: it has its own. */
export function useAlone() {
  const [together, house] = [useTogether(), useHouse()];
  return together || house;
}

/** The sticky notes and the + float on Home, or have a place of their own in its one picture. */
type Docked = 'sticky';
const openers: Partial<Record<Docked, () => void>> = {};

/** The clock with its cells leaves both corners free: the + on the left, the notes on the right. */
export function useDocked() {
  const [picture, { style }] = [useOnePicture(), useSettings().settings];
  return picture && !['rings', 'honeycomb'].includes(homeTop(style));
}
export const openDocked = (what: Docked) => openers[what]?.();
/** For the buttons themselves: how to open what is behind them. */
export function useOpener(what: Docked, open: () => void) {
  useEffect(() => { openers[what] = open; return () => { delete openers[what]; }; });
}
