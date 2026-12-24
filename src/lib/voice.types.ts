/** What someone said: the sound, if this phone can keep it, and the words. */
export interface Spoken { file: { uri: string; type: string; ending: string } | null; text: string }
export interface Recorder {
  /** Ends the recording and gives what was said. */
  stop: () => Promise<Spoken>;
  /** Throws it away. */
  cancel: () => void;
}
/** `onText` gets everything heard so far. `onEnd` is called if the phone ends it by itself. */
export type StartRecording = (on: { onText: (text: string) => void; onEnd: () => void }) => Promise<Recorder>;

/** Puts pieces of speech together. Some phones send each sentence on its own, others everything so far. */
export function joinSpeech(before: string, next: string): string {
  const [a, b] = [before.trim(), next.trim()];
  if (!a || !b) return a || b;
  return b.toLowerCase().startsWith(a.toLowerCase()) ? b : `${a} ${b}`;
}
