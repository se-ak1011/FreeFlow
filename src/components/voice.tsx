import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSession } from '@/features/account/session';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { success, tick } from '@/lib/haptics';
import { newPath, tidyFiles, usePhoto } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import { startRecording } from '@/lib/voice';
import { joinSpeech, type Recorder } from '@/lib/voice.types';
import { radius, space } from '@/theme';
import { Field } from './forms';
import { useColors } from './look';
import { Press } from './motion';
import { Button, Icon, IconButton, T, useAccent } from './ui';

/** The longest voice note, in seconds. */
const longest = 300;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

async function upload(userId: string, file: { uri: string; type: string; ending: string }) {
  const path = newPath(userId, file.ending);
  await run(supabase.storage.from('voice').upload(path, await (await fetch(file.uri)).arrayBuffer(), { contentType: file.type }));
  return path;
}

/** Listens, and puts the words behind what is there already. With `onVoice` the recording is kept too. */
export function useSay({ voice, onVoice, value, onChangeText, keeps, maxLength }: { voice?: string | null; onVoice?: (path: string | null) => void; value: string; onChangeText: (text: string) => void; keeps?: boolean; maxLength?: number }) {
  const { session } = useSession();
  const [state, setState] = useState<'idle' | 'starting' | 'recording' | 'saving'>('idle');
  const [heard, setHeard] = useState('');
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<Recorder | null>(null);
  const stopRef = useRef(() => {});
  const files = useRef(new Set<string>());
  const gone = useRef(false);

  useEffect(() => { if (voice) files.current.add(voice); }, [voice]);
  useEffect(() => {
    const all = files.current;
    gone.current = false;
    return () => {
      gone.current = true;
      recorder.current?.cancel();
      // Recordings that didn't end up in a saved note.
      if (!keeps && all.size) void tidyFiles('voice', [...all]);
    };
  }, [keeps]);
  useEffect(() => {
    if (state !== 'recording') return;
    const start = Date.now();
    const timer = setInterval(() => {
      const now = (Date.now() - start) / 1000;
      setSeconds(now);
      if (now >= longest) stopRef.current();
    }, 250);
    return () => clearInterval(timer);
  }, [state]);

  const start = async () => {
    tick();
    setState('starting');
    setHeard('');
    setSeconds(0);
    try {
      const next = await startRecording({ onText: setHeard, onEnd: () => stopRef.current() });
      if (gone.current) return next.cancel();
      recorder.current = next;
      setState('recording');
    } catch (error) {
      setState('idle');
      notify(errorMessage(error instanceof Error && error.message === 'microphone_denied' ? error : new Error('recording_failed')));
    }
  };
  const stop = async () => {
    const now = recorder.current;
    if (!now) return;
    recorder.current = null;
    setState('saving');
    try {
      const { file, text } = await now.stop();
      if (text) onChangeText(joinSpeech(value, text).slice(0, maxLength));
      if (file && onVoice) {
        const path = await upload(session!.user.id, file);
        files.current.add(path);
        onVoice(path);
      }
      if ((file && onVoice) || text) success();
      else notify(errorMessage(new Error('recording_failed')));
    } catch (error) {
      notify(errorMessage(error));
    }
    setState('idle');
  };
  useEffect(() => { stopRef.current = () => void stop(); });
  return { state, heard, seconds, start: () => void start(), stop: () => void stop() };
}

/** While it listens: what it hears, and how to stop. */
export function Listening({ say }: { say: ReturnType<typeof useSay> }) {
  const colors = useColors();
  return (
    <View style={[styles.panel, { backgroundColor: colors.dangerSoft }]}>
          <View style={styles.line}>
            <Pulse color={colors.danger} />
            <T kind="label" style={{ flex: 1 }}>Listening, {clock(say.seconds)}</T>
            <Button small label="Stop" icon="square" onPress={say.stop} />
          </View>
          <T kind="small" color={colors.ink}>{say.heard || 'Just talk. The words appear here.'}</T>
        </View>
  );
}

/** A field for notes that you can also say out loud. The words land in the text, and the recording is kept next to it. */
export function NoteField({ voice, onVoice, value, onChangeText, keeps, ...field }: Omit<ComponentProps<typeof Field>, 'value' | 'onChangeText' | 'multiline'> & {
  value: string;
  onChangeText: (text: string) => void;
  /** Leave out `onVoice` to keep only the words. */
  voice?: string | null;
  onVoice?: (path: string | null) => void;
  /** The note stays around after this closes, so its recording has to as well. */
  keeps?: boolean;
}) {
  const colors = useColors();
  const say = useSay({ voice, onVoice, value, onChangeText, keeps, maxLength: field.maxLength });
  return (
    <View style={{ gap: space.s }}>
      <Field multiline value={value} onChangeText={onChangeText} {...field} />
      {say.state === 'recording' ? (
        <Listening say={say} />
      ) : say.state !== 'idle' ? (
        <T kind="small">{say.state === 'saving' ? 'Saving your voice note…' : 'One moment…'}</T>
      ) : voice ? (
        <View style={styles.line}>
          <View style={{ flex: 1 }}><VoicePlayer path={voice} /></View>
          <IconButton name="x" label="Remove the voice note" color={colors.muted} onPress={() => onVoice?.(null)} />
        </View>
      ) : (
        <View style={{ alignSelf: 'flex-start' }}><Button small kind="soft" icon="mic" label="Say it instead" onPress={say.start} /></View>
      )}
    </View>
  );
}

function Pulse({ color }: { color: string }) {
  const beat = useSharedValue(1);
  useEffect(() => { beat.set(withRepeat(withTiming(0.35, { duration: 700 }), -1, true)); }, [beat]);
  const style = useAnimatedStyle(() => ({ opacity: beat.value }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

/** Plays a voice note. */
export function VoicePlayer({ path }: { path: string }) {
  const source = usePhoto('voice', path);
  // The link is renewed now and then: that shouldn't start it over.
  const [first, setFirst] = useState<{ path: string; uri: string } | null>(null);
  if (source && first?.path !== path) setFirst({ path, uri: source.uri });
  const ready = first?.path === path ? first.uri : null;
  return ready ? <Player key={ready} uri={ready} /> : <T kind="small">Loading the voice note…</T>;
}

function Player({ uri }: { uri: string }) {
  const accent = useAccent();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const total = Number.isFinite(status.duration) ? status.duration : 0;
  const at = status.didJustFinish ? 0 : status.currentTime;
  const toggle = async () => {
    tick();
    if (status.playing) return player.pause();
    // Also with the phone on silent, and through the speaker after recording.
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    if (status.didJustFinish || (total && status.currentTime >= total - 0.1)) await player.seekTo(0);
    player.play();
  };
  return (
    <Press accessibilityRole="button" accessibilityLabel={status.playing ? 'Pause the voice note' : 'Play the voice note'} onPress={() => void toggle()} style={[styles.player, { backgroundColor: accent.soft }]}>
      <View style={[styles.play, accent.solid]}><Icon name={status.playing ? 'pause' : 'play'} size={16} color={accent.on} /></View>
      <View style={[styles.track, { backgroundColor: `${accent.strong}33` }]}><View style={{ height: 5, borderRadius: 3, width: `${total ? Math.min(100, (at / total) * 100) : 0}%`, backgroundColor: accent.strong }} /></View>
      <T kind="small" size={12.5} color={accent.strong}>{clock(status.playing || at ? at : total)}</T>
    </Press>
  );
}

const styles = StyleSheet.create({
  panel: { padding: space.m, gap: space.s, borderRadius: radius.s },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  dot: { width: 12, height: 12, borderRadius: 6 },
  player: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44, paddingLeft: 5, paddingRight: space.m, borderRadius: radius.pill },
  play: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 5, borderRadius: 3, overflow: 'hidden' },
});
