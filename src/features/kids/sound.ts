import * as Speech from 'expo-speech';
import { useKid } from './kid';
import { spokenIn, type Language, type Words } from './words';

/** Says it in English, then in Spanish, or whatever this child hears. */
export function speak(words: Words, language: Language) {
  void Speech.stop();
  for (const part of spokenIn(words, language)) Speech.speak(part.text, { language: part.language, rate: 0.85 });
}
export const hush = () => void Speech.stop();

/** `say` is for what talks by itself, and only does if a parent switched that on. `tell` answers a tap on a word or a loudspeaker. */
export function useSay() {
  const { sounds, quiet, language } = useKid();
  const tell = (words: Words) => { if (!quiet) speak(words, language); };
  return { on: sounds, tell, say: (words: Words) => { if (sounds) tell(words); } };
}
