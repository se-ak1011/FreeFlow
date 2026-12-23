import { createContext, use } from 'react';
import { makeLook, type Accent } from '@/theme';

const defaultLook = makeLook();

/** Colours, lettering and photos the signed-in person chose. The defaults apply before signing in. */
export const LookContext = createContext(defaultLook);
export const useLook = () => use(LookContext);

/** The space this part of the app belongs to. */
export const AccentContext = createContext<Accent>(defaultLook.accents.home);
export const useAccent = () => use(AccentContext);
