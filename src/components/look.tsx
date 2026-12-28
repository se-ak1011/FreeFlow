import { createContext, use } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { makeLook, type Accent, type Area, type Colors, type Look, type Tone } from '@/theme';

const defaultLook = makeLook();

/** Colours, lettering and photos the signed-in person chose. The defaults apply before signing in. */
export const LookContext = createContext(defaultLook);
export const useLook = () => use(LookContext);
/** Text, lines and surfaces: they depend on whether someone has a black or a light background. */
export const useColors = () => useLook().colors;

/** The space this part of the app belongs to. */
export const AccentContext = createContext<Accent>(defaultLook.accents.home);
export const useAccent = () => use(AccentContext);

/** A style sheet that follows those colours: made once for each background. */
export function themed<S extends Record<string, ViewStyle | TextStyle | ImageStyle>>(make: (colors: Colors) => S & Record<string, ViewStyle | TextStyle | ImageStyle>) {
  const sheets = new Map<Colors, S>();
  return function useThemed(): S {
    const colors = useColors();
    let sheet = sheets.get(colors);
    if (!sheet) sheets.set(colors, sheet = StyleSheet.create(make(colors)) as S);
    return sheet;
  };
}

/** The colours of something on a card: what someone chose for it, else those of the space it is in or, on Home, comes from, else its own. */
export function useTint(): (own: Tone | undefined, chosen?: Tone, from?: string) => Accent | Look['tones'][Tone] {
  const accent = useAccent();
  const { picks, tones, accents } = useLook();
  return (own, chosen, from = '') => (chosen && picks[chosen]) || (accent.area !== 'home' ? accent : from in accents && from !== 'home' ? accents[from as Area] : (own && tones[own]) || accent);
}
