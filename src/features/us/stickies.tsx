import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View, type TextStyle, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { themed } from '@/components/look';
import { Press } from '@/components/motion';
import { railWidth } from '@/components/tab-bar';
import { Icon, T, useLook, type IconName } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useSuggestions } from '@/features/dashboard/data';
import { noteSize, useCorner } from '@/features/notes/quick-note';
import { useDocked, useOpener } from '@/features/home/dock';
import { useSilent } from '@/features/reminders/store';
import { useSpot } from '@/features/tour/spots';
import { useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import type { Suggestion } from '@/lib/types';
import { space } from '@/theme';
import { answerSuggestion, peelSuggestion } from './api';
import { hanging, ideaStage, lastWord, settled, whenText } from './ideas';
import { talkWhen } from './talk';
import type { Nudge } from './status';
import { nudgeSeen, putOff, useNudge } from './use-nudge';
import { SuggestionSheet, SuggestSheet, WordsSheet } from './suggestions';

const size = 44;
const shades = ['violet', 'plum', 'periwinkle', 'indigo'] as const;
/** Paper in the colours of the palette, like the sticky notes that Home can be made of. */
function usePapers() {
  const { mode, tones, colors } = useLook();
  const papers = shades.map((s) => (mode === 'dark' ? tones[s].strong : tones[s].soft));
  return { papers, ink: mode === 'dark' ? '#1A1129' : colors.ink, paperOf: (id: string) => papers[parseInt(id.slice(0, 4), 16) % papers.length] ?? papers[0] };
}

/** On Home: a stack of sticky notes to write one for the other, and what hangs here from them. */
export function Stickies() {
  const styles = useStyles();
  const spot = useSpot('sticky');
  const { me, partner } = useCouple();
  const { tabs, accents } = useLook();
  const { paperOf } = usePapers();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { bottom, right, plus, typing, onBar } = useCorner();
  const home = usePathname() === '/home';
  const all = useSuggestions(20_000).data;
  const [writing, setWriting] = useState<'new' | 'note' | null>(null);
  const [open, setOpen] = useState<{ of: Suggestion; how?: 'words' | 'time' } | null>(null);
  // What was answered here stays until it is swiped away, and what was swiped away doesn't come back while that is being saved.
  const [answered, setAnswered] = useState<{ of: Suggestion; text: string } | null>(null);
  const [peeled, setPeeled] = useState<string[]>([]);
  const waiting = useNudge();
  const docked = useDocked();
  // They hang here again once Do Not Disturb is off.
  const silent = useSilent();
  useOpener('sticky', () => setWriting('new'));
  if (!home || !partner) return null;
  const stamp = (s: Suggestion) => `${s.id} ${s.changed_at}`;
  const notes = (silent ? [] : hanging(all ?? [], me.id)).filter((s) => !peeled.includes(stamp(s)) && s.id !== answered?.of.id);
  const top = answered?.of ?? notes[0];
  const nudge = waiting?.here && !answered && !silent ? waiting : null;
  const under = notes.filter((s) => s !== top).slice(0, 2);
  const left = insets.left + space.l + (tabs === 'left' ? railWidth : 0);
  // Opposite the +, just as high. Where Flow has that corner, above it.
  const beside = onBar && plus.right === undefined;
  const above = beside ? plus.bottom + (noteSize - size) / 2 : plus.right === undefined ? bottom + noteSize + 10 : Math.max(plus.bottom, bottom) + noteSize + 10;
  // Paper on the left hangs above the +.
  const paper = (plus.right === undefined ? plus.bottom : bottom) + noteSize + 14;
  return (
    <>
      {nudge && !typing ? (
        <View pointerEvents="box-none" style={[styles.place, { left, bottom: paper, width: Math.min(300, width - left - right - noteSize - space.m) }]}>
          <NudgeNote key={nudge.id} nudge={nudge} more={notes.length} />
        </View>
      ) : top && !typing ? (
        <View pointerEvents="box-none" style={[styles.place, { left, bottom: paper, width: Math.min(300, width - left - right - noteSize - space.m) }]}>
          {under.map((s, i) => <View key={s.id} aria-hidden style={[styles.note, styles.under, { backgroundColor: paperOf(s.id), transform: [{ rotate: i ? '-4deg' : '3.5deg' }] }]} />)}
          <Sticky key={top.id} note={top} answered={answered?.text} more={notes.length - (answered ? 0 : 1)}
            onAnswered={(text) => setAnswered({ of: top, text })} onOpen={(how) => setOpen({ of: top, how })} onWrite={() => setWriting('note')}
            onPeeled={() => { setPeeled((l) => [...l, stamp(top)]); setAnswered(null); }} />
        </View>
      ) : null}
      {typing || docked ? null : (
        <Animated.View entering={ZoomIn.duration(200)} exiting={ZoomOut.duration(150)} style={[styles.place, { bottom: above, right: beside ? insets.right + 5 + (noteSize - size) / 2 : right + (noteSize - size) / 2 }]}>
          <View ref={spot} collapsable={false}>
            <Press accessibilityRole="button" accessibilityLabel={`Sticky note for ${partner.display_name}`} onPress={() => { tick(); setWriting('new'); }} style={styles.button}>
              <View style={[styles.sheet, { backgroundColor: accents.us.strong, transform: [{ rotate: '-20deg' }] }]} />
              <View style={[styles.sheet, { backgroundColor: accents.me.strong, transform: [{ rotate: '14deg' }] }]} />
              <View style={[styles.sheet, { backgroundColor: accents.home.fill, transform: [{ rotate: '-3deg' }] }]}><Icon name="edit-3" size={16} color={accents.home.on} /></View>
            </Press>
          </View>
        </Animated.View>
      )}
      {writing ? <SuggestSheet start={writing === 'note' ? 'note' : undefined} onClose={() => setWriting(null)} /> : null}
      {open?.how === 'words' ? (
        <WordsSheet suggestion={open.of} onClose={() => setOpen(null)} onTime={() => setOpen({ of: open.of, how: 'time' })}
          onSent={(words) => { setAnswered({ of: open.of, text: `You: ${words}` }); setOpen(null); }} />
      ) : open ? <SuggestionSheet suggestion={open.of} retime={open.how === 'time'} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/** The partner did something that waits for this person. It comes back tomorrow for as long as it does. */
function NudgeNote({ nudge, more }: { nudge: Nudge; more: number }) {
  const styles = useStyles();
  const { ink, papers } = usePapers();
  const read = nudge.from === 'read';
  return (
    <Animated.View entering={FadeIn.duration(250)} testID="nudge" style={[styles.note, { backgroundColor: papers[1], transform: [{ rotate: '-1.2deg' }] }]}>
      <T kind="small" size={13} strong color={ink} style={{ minHeight: 24 }}>{`${nudge.path.startsWith('/us/bridges') ? 'Bridge' : 'Check-in'}${more ? `, ${more} more under this` : ''}`}</T>
      <T kind="heading" size={23} color={ink} accessibilityRole="text">{nudge.title}</T>
      <T size={14.5} color={ink}>{nudge.text}</T>
      <View style={styles.row}>
        <Pill dark label={nudge.go} onPress={() => { if (read) nudgeSeen(nudge.id); router.push(nudge.path); }} />
        <Pill label={read ? 'Got it' : 'Tomorrow'} onPress={() => (read ? nudgeSeen(nudge.id) : putOff(nudge.id))} />
      </View>
    </Animated.View>
  );
}

/** One note. It can be moved out of the way; off the screen only goes what needs no answer any more. */
function Sticky({ note: s, answered, more, onAnswered, onOpen, onWrite, onPeeled }: {
  note: Suggestion; /** What you just answered. */ answered?: string; more: number; onAnswered: (text: string) => void; onOpen: (how?: 'words' | 'time') => void; onWrite: () => void; onPeeled: () => void;
}) {
  const { ink, paperOf } = usePapers();
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const { me, partner, partnerName } = useCouple();
  const { act, busy } = useAction();
  const stage = answered === undefined ? ideaStage(s, me.id) : null;
  const asks = stage === 'answer';
  const free = !asks || settled(s, me.id);
  const [first, setFirst] = useState(false);
  const [x, y, fromX, fromY] = [useSharedValue(0), useSharedValue(0), useSharedValue(0), useSharedValue(0)];

  const off = async () => {
    if (await act(() => peelSuggestion(s.id))) onPeeled();
    else { x.set(withSpring(0)); y.set(withSpring(0)); }
  };
  const peel = (way: number) => { success(); x.set(withTiming(way * (width + 60), { duration: 240 }, (done) => { if (done) scheduleOnRN(off); })); };
  const nudge = () => { setFirst(true); tick(); };
  const drag = Gesture.Pan().minDistance(8).enabled(!busy)
    .onStart(() => { fromX.set(x.value); fromY.set(y.value); })
    .onUpdate((e) => { x.set(fromX.value + e.translationX); y.set(fromY.value + e.translationY); })
    .onEnd((e) => {
      const swiped = Math.abs(e.translationX) > 90 || (Math.abs(e.velocityX) > 800 && Math.abs(e.translationX) > 30);
      if (swiped && free) scheduleOnRN(peel, e.translationX < 0 ? -1 : 1);
      else {
        // A question stays where it is put, so it can be moved out of the way, but never off the screen.
        if (Math.abs(x.value) > width * 0.45) scheduleOnRN(nudge);
        x.set(withSpring(asks ? Math.min(width * 0.2, Math.max(-width * 0.12, x.value)) : 0));
        y.set(withSpring(asks ? Math.min(30, Math.max(-height * 0.6, y.value)) : 0));
      }
    });
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${-1.2 + x.value / 40}deg` }] }));

  const answer = async (yes: boolean) => {
    if (await act(() => answerSuggestion(s.id, yes ? 'yes' : 'no', '', null))) { success(); onAnswered(yes ? `You said yes.${s.day ? ' It’s in the calendar.' : ''}` : 'You said no, not this time.'); }
  };
  const words = answered ??
    ( stage === 'over' ? 'The day has passed.' : stage === 'note' ? '' : s.suggestion_notes.length ? lastWord(s, { id: partner!.id, name: partnerName }) : s.note);
  return (
    <GestureDetector gesture={drag}>
      <Animated.View entering={FadeIn.duration(250)} testID="sticky" style={[styles.note, { backgroundColor: paperOf(s.id) }, moved]}>
        <View style={styles.head}>
          <T kind="small" size={13} strong color={ink} style={{ flex: 1 }}>{asks ? `${partnerName} asks` : `From ${s.created_by === me.id ? 'you' : partnerName}`}{more > 0 ? `, ${more} more under this` : ''}</T>
          {!free ? null : <Press accessibilityRole="button" accessibilityLabel="Swipe it away" hitSlop={10} disabled={busy} onPress={() => peel(1)} style={styles.close}><Icon name="x" size={18} color={ink} /></Press>}
        </View>
        <Press accessibilityRole="button" accessibilityLabel={`Open the note: ${s.title}`} disabled={!s.asks || answered !== undefined} onPress={() => { tick(); onOpen(); }} style={{ gap: 2 }}>
          <T kind="heading" size={s.title.length > 60 ? 18 : 23} color={ink} numberOfLines={6} accessibilityRole="text">{s.title}</T>
          {s.asks ? <T kind="label" size={15} color={ink}>{s.talk ? talkWhen(s) : whenText(s.day, s.starts)}</T> : null}
          {words ? <T size={14.5} color={ink} numberOfLines={4}>{words}</T> : null}
        </Press>
        {asks ? (
          <View style={styles.row}>
            {s.talk && !s.day ? <Pill icon="clock" label="Choose a time" dark disabled={busy} onPress={() => onOpen('time')} /> : <Pill icon="check" label="Yes" dark disabled={busy} onPress={() => void answer(true)} />}
            {s.talk && !s.day ? null : s.talk ? <Pill label="Another time" disabled={busy} onPress={() => onOpen('time')} /> : <Pill label="No" disabled={busy} onPress={() => void answer(false)} />}
            <Pill label="Notes" icon="edit-3" disabled={busy} onPress={() => onOpen('words')} />
          </View>
        ) : stage === 'waiting' ? <View style={styles.row}><Pill label="Write back" onPress={() => onOpen('words')} /></View>
          : stage === 'note' ? <View style={styles.row}><Pill label="Write back" onPress={onWrite} /></View> : null}
        <T kind="small" size={12.5} color={ink} style={{ opacity: first && !free ? 1 : 0.7 }}>{!free ? (first ? 'Answer it first, then you can swipe it away.' : 'In the way? Drag it somewhere else.') : 'Swipe it away and it’s gone.'}</T>
      </Animated.View>
    </GestureDetector>
  );
}

function Pill({ label, icon, dark, disabled, onPress }: { label: string; icon?: IconName; dark?: boolean; disabled?: boolean; onPress: () => void }) {
  const { ink, papers } = usePapers();
  const styles = useStyles();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tick(); onPress(); }} style={[styles.pill, { borderColor: ink }, dark && { backgroundColor: ink }]}>
      {icon ? <Icon name={icon} size={16} color={dark ? papers[0] : ink} /> : null}
      <T kind="label" size={14.5} color={dark ? papers[0] : ink}>{label}</T>
    </Press>
  );
}

const useStyles = themed(() => ({
  place: { position: 'absolute' },
  button: { width: size, height: size, alignItems: 'center', justifyContent: 'center' },
  sheet: { position: 'absolute', width: 34, height: 34, borderRadius: 4, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(20, 10, 40, 0.35)' },
  note: { padding: space.m, paddingTop: space.s, gap: space.s, borderRadius: 6, borderBottomRightRadius: 22, boxShadow: '0 10px 26px rgba(10, 4, 24, 0.45)' } satisfies ViewStyle & TextStyle,
  under: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 28, gap: space.s },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginRight: -6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s, marginTop: 2 },
  pill: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
}));
