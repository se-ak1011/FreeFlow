import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, type RecordingOptions } from 'expo-audio';
// Its recorder is only offered as a hook, which can't be used here.
import AudioModule from 'expo-audio/build/AudioModule';
import { createRecordingOptions } from 'expo-audio/build/utils/options';
import { ExpoSpeechRecognitionModule as Speech } from 'expo-speech-recognition';
import { Platform } from 'react-native';
import { joinSpeech, type Recorder, type Spoken, type StartRecording } from './voice.types';

/** Room to finish the last words after someone taps stop. */
const patience = 4000;

/** Records and writes out what is said with the phone's own speech service. */
export const startRecording: StartRecording = async ({ onText, onEnd }) => {
  if (Speech.isRecognitionAvailable() && (await Speech.requestPermissionsAsync()).granted) return withWords(onText, onEnd);
  return soundOnly();
};

async function withWords(onText: (text: string) => void, onEnd: () => void): Promise<Recorder> {
  const keepsSound = Speech.supportsRecording();
  let text = '';
  let latest = '';
  let uri: string | null = null;
  let started = false;
  let ended = false;
  let failed = false;
  let stopping = false;
  let finish: (() => void) | undefined;
  const listeners = [
    Speech.addListener('audiostart', () => { started = true; }),
    Speech.addListener('audioend', (e) => { uri = e.uri ?? uri; }),
    Speech.addListener('result', (e) => {
      latest = joinSpeech(text, e.results[0]?.transcript ?? '');
      if (e.isFinal) text = latest;
      onText(latest);
    }),
    // Silence counts as an error too: the sound is kept all the same.
    Speech.addListener('error', (e) => { failed = e.error !== 'no-speech' && e.error !== 'aborted'; }),
    Speech.addListener('end', () => { ended = true; finish?.(); if (!stopping && started) onEnd(); }),
  ];
  const done = () => listeners.forEach((l) => l.remove());
  Speech.start({
    lang: Intl.DateTimeFormat().resolvedOptions().locale || 'en-GB', interimResults: true, maxAlternatives: 1, addsPunctuation: true, continuous: keepsSound,
    // On an iPhone nothing has to leave the phone for this, and there it also lifts the limit of a minute.
    requiresOnDeviceRecognition: Platform.OS === 'ios' && Speech.supportsOnDeviceRecognition(),
    iosTaskHint: 'dictation', androidAudioFocus: true,
    ...(keepsSound && { recordingOptions: { persist: true, outputSampleRate: 16000, outputEncoding: 'pcmFormatInt16' as const } }),
  });
  // Without its language on the phone it stops straight away: then keep the sound alone.
  await new Promise((resolve) => setTimeout(resolve, 700));
  if (ended && failed && !latest) {
    done();
    return soundOnly();
  }
  return {
    stop: async () => {
      stopping = true;
      if (!ended) {
        await new Promise<void>((resolve) => { finish = resolve; setTimeout(resolve, patience); Speech.stop(); });
      }
      done();
      return { file: uri ? { uri, type: 'audio/wav', ending: 'wav' } : null, text: latest };
    },
    cancel: () => { stopping = true; done(); Speech.abort(); },
  };
}

const small: RecordingOptions = { ...RecordingPresets.LOW_QUALITY, extension: '.m4a', android: { extension: '.m4a', outputFormat: 'mpeg4', audioEncoder: 'aac' } };

/** For phones that can't write out speech while recording. */
async function soundOnly(): Promise<Recorder> {
  if (!(await requestRecordingPermissionsAsync()).granted) throw new Error('microphone_denied');
  await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
  const recorder = new AudioModule.AudioRecorder(createRecordingOptions(small));
  await recorder.prepareToRecordAsync(small);
  recorder.record();
  const stop = async (): Promise<Spoken> => {
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    return { file: recorder.uri ? { uri: recorder.uri, type: 'audio/mp4', ending: 'm4a' } : null, text: '' };
  };
  return { stop, cancel: () => void stop().catch(() => {}) };
}
