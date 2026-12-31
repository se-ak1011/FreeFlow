import { useLook } from '@/components/ui';

/** The colours of the two: gold for whose phone it is. */
export function useSides() {
  const { accents, colors, mode } = useLook();
  const ink = mode === 'dark' ? accents.home.page : colors.surface;
  return [{ fill: accents.home.fill, line: ink }, { fill: accents.us.strong, line: ink }] as const;
}
