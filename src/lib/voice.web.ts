import { joinSpeech, type StartRecording } from './voice.types';

interface WebSpeech {
  lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
}

/** For trying things out in a browser. The app itself uses voice.ts. */
export const startRecording: StartRecording = async ({ onText }) => {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    throw new Error('microphone_denied');
  }
  const parts: Blob[] = [];
  const recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => parts.push(e.data);
  recorder.start();
  const Speech = (window as unknown as { SpeechRecognition?: new () => WebSpeech; webkitSpeechRecognition?: new () => WebSpeech });
  const Recognition = Speech.SpeechRecognition ?? Speech.webkitSpeechRecognition;
  const speech = Recognition ? new Recognition() : null;
  let text = '';
  if (speech) {
    speech.lang = navigator.language;
    speech.continuous = true;
    speech.interimResults = true;
    speech.onresult = (e) => {
      text = Array.from(e.results).reduce((all, r) => joinSpeech(all, r[0].transcript), '');
      onText(text);
    };
    speech.start();
  }
  const end = () => stream.getTracks().forEach((t) => t.stop());
  return {
    stop: async () => {
      speech?.stop();
      await new Promise((resolve) => { recorder.onstop = resolve; recorder.stop(); });
      end();
      return { file: { uri: URL.createObjectURL(new Blob(parts, { type: 'audio/webm' })), type: 'audio/webm', ending: 'webm' }, text };
    },
    cancel: () => { speech?.abort(); recorder.stop(); end(); },
  };
};
