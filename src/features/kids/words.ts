/** Something in both languages. */
export interface Words { en: string; es: string }
export type Language = 'both' | 'es' | 'en';
export const languages = [
  { value: 'both', label: 'Both' }, { value: 'es', label: 'Spanish' }, { value: 'en', label: 'English' },
] as const;
export const w = (en: string, es: string): Words => ({ en, es });

/** What is written: the first is large, the second under it. The same word in both is written once. */
export const written = ({ en, es }: Words, language: Language): [string, string | null] =>
  (language === 'es' ? [es, null] : language === 'en' || en === es ? [en, null] : [en, es]);
/** What is said, each in its own voice. */
export const spokenIn = ({ en, es }: Words, language: Language): { text: string; language: 'en-GB' | 'es-ES' }[] => [
  ...(language === 'es' ? [] : [{ text: en, language: 'en-GB' as const }]), ...(language === 'en' ? [] : [{ text: es, language: 'es-ES' as const }]),
];
