import { createContext, use } from 'react';
import { backdrops, type Age, type KidColours } from './ages';
import type { Language } from './words';

/** How the space is for the child who is in it. */
export interface Kid {
  colours: KidColours;
  language: Language;
  age: Age;
  /** Whether menus and games talk by themselves. */
  sounds: boolean;
  /** A preview for the parents: nothing talks. */
  quiet: boolean;
}
export const KidContext = createContext<Kid>({ colours: backdrops[0].colours, language: 'both', age: 'little', sounds: false, quiet: false });
export const useKid = () => use(KidContext);
/** For helper texts, which would crowd the page in two languages. */
export const useOne = () => { const { language } = useKid(); return (en: string, es: string) => (language === 'es' ? es : en); };
