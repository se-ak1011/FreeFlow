import * as Speech from 'expo-speech';
import { createContext, use } from 'react';

/** Whether a parent switched reading out loud on for this child. Without it, everything but the videos is silent. */
export const SoundContext = createContext(false);

export const speak = (text: string) => {
  void Speech.stop();
  Speech.speak(text, { language: 'en-GB', rate: 0.9 });
};
const silence = () => {};
export const hush = () => void Speech.stop();

export function useSay() {
  const on = use(SoundContext);
  return { on, say: on ? speak : silence };
}
