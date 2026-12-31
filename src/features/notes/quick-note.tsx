import { router, useGlobalSearchParams, usePathname, useSegments } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chips, Sheet } from '@/components/forms';
import { themed } from '@/components/look';
import { Press } from '@/components/motion';
import { barHeight, railWidth } from '@/components/tab-bar';
import { Button, Icon, T, useLook } from '@/components/ui';
import { NoteField } from '@/components/voice';
import { usePremium } from '@/components/premium';
import { useCouple } from '@/features/account/session';
import { useBusinessChoice } from '@/features/business/choice';
import { SnapSheet } from '@/features/snap/sheet';
import { useAddLine } from '@/features/add/add-line';
import { useAddOpener } from '@/features/add/open';
import { useDocked } from '@/features/home/dock';
import type { Aim } from '@/features/add/sort';
import { useSpot } from '@/features/tour/spots';
import { useAction } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { deleteQuickNote, saveQuickNote, type NoteValues } from './api';
import { canPin, isPinned, offerNote, pin } from './shortcut';

export function QuickNoteSheet({ note, onChange, onClose, onSaved, canHide = true, seeAll, onSnap, onElse }: {
  note: NoteValues;
  onChange: (note: NoteValues) => void;
  onClose: () => void;
  onSaved: () => void;
  /** Only whoever wrote a shared note can make it private. */
  canHide?: boolean;
  seeAll?: () => void;
  /** Takes a photo instead of writing. */
  onSnap?: () => void;
  /** It is something else after all. */
  onElse?: () => void;
}) {
  const { me, relationshipId, sharing, forGood } = useCouple();
  // A recording changes the words and the sound shortly after each other.
  const latest = useRef(note);
  useEffect(() => { latest.current = note; }, [note]);
  const set = (values: Partial<NoteValues>) => { latest.current = { ...latest.current, ...values }; onChange(latest.current); };
  const { act, busy } = useAction();
  const premium = usePremium().flow;
  const { id, shared, voice } = note;
  const [offered, setOffered] = useState(() => !id && canPin() && !isPinned());
  const body = note.body.trim() || (voice ? 'Voice note' : '');
  const save = async () => {
    if (!await act(() => saveQuickNote({ id, body, shared, voice }, me.id, relationshipId))) return;
    success();
    onSaved();
  };
  return (
    <Sheet title={id ? 'Edit note' : 'Quick note'} onClose={onClose}>
      <NoteField label="What’s on your mind?" autoFocus={!id && !voice} value={note.body} onChangeText={(v) => set({ body: v })} maxLength={4000} voice={voice} onVoice={(path) => set({ voice: path })} keeps={!id} />
      {relationshipId && sharing.length && canHide ? (
        <Chips label="Who can see it?" value={shared} onChange={(v) => onChange({ ...note, shared: v })} options={sharing} />
      ) : <T kind="small">{shared && sharing.length ? 'You can both see this.' : 'Only you can see this.'}</T>}
      <Button label="Save note" busy={busy} disabled={!body} onPress={() => void save()} />
      {onSnap ? <Button icon="camera" kind="soft" premium={premium} label="Snap a letter, bill or payslip" onPress={() => { tick(); onSnap(); }} /> : null}
      {onElse && !voice ? <Button icon="check-square" kind="soft" label="Make it a to-do, event or shopping" onPress={() => { tick(); onElse(); }} /> : null}
      {offered ? <Button label="Add to my home screen" icon="plus-square" kind="plain" onPress={() => { setOffered(false); void pin().catch(() => {}); }} /> : null}
      {seeAll ? <Button label="See all notes" kind="plain" onPress={seeAll} /> : null}
      {id ? (
        <Button label="Delete note" kind="danger" onPress={() => confirm('Delete this note?', shared ? forGood : 'This can’t be undone.', 'Delete',
          async () => { if (await act(() => deleteQuickNote(id))) onSaved(); })} />
      ) : null}
    </Sheet>
  );
}

export const noteSize = 52;
const size = noteSize;
const empty: NoteValues = { body: '', shared: false, voice: null };

/** Where the + goes, for it and for what stands above it. `hidden`: this page has none. */
export function useCorner() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { tabs } = useLook();
  const { settings, relationship } = useCouple();
  const inTabs = (useSegments() as string[]).includes('(tabs)');
  const path = usePathname();
  const hidden = path === '/account' || path === '/look' || path === '/personal' || path === '/habits' || path === '/kids-setup' || path === '/locked' || path === '/wallet' || path === '/clock' || path === '/reminders' || path.startsWith('/games');
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const listeners = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => listeners.forEach((l) => l.remove());
  }, []);
  // On the bar if it is there, in the corner otherwise.
  const onBar = inTabs && (tabs === 'home' || tabs === 'all' || tabs === 'grouped');
  const right = onBar && tabs === 'home' ? (width / 5 - size) / 2 : onBar ? 10 : inTabs && tabs === 'right' ? (railWidth - size) / 2 : space.l;
  const bottom = insets.bottom + (onBar ? 7 : inTabs && tabs === 'right' ? space.s : space.l);
  // The + is on the other side, above the bar. Where the button of the menu is there already, it goes above Flow. Without Flow it takes the corner.
  const taken = !settings.style.flow?.off && Boolean(relationship);
  const plus = !taken ? { bottom, right: insets.right + right }
    : inTabs && tabs === 'menu' ? { bottom: bottom + size + 10, right: insets.right + right }
      : { bottom: onBar ? insets.bottom + barHeight + 3 : bottom, left: insets.left + (onBar ? 5 : inTabs && tabs === 'left' ? railWidth + space.m : space.l) };
  return { typing, hidden, onBar, bottom, right: insets.right + right, plus };
}

function AddSheet({ aim, onClose, onSnap, onNote }: { aim: Aim; onClose: () => void; onSnap: () => void; onNote: (body: string) => void }) {
  const premium = usePremium().flow;
  const { line, sheet } = useAddLine(aim, { autoFocus: true, onFull: (u) => onNote(u.title), extra: <Button small kind="soft" icon="camera" premium={premium} label="Snap it" onPress={() => { tick(); onSnap(); }} /> });
  // One sheet at a time: the full form takes the place of the line.
  return sheet ?? <Sheet title="Add" onClose={onClose}>{line}</Sheet>;
}

/** The + for a quick note, at the bottom left of every page but the settings, where it would cover things. Flow has the other corner. An unfinished note is still there when you open it again. */
export function QuickNoteButton() {
  const styles = useStyles();
  const { accents } = useLook();
  const spot = useSpot('note');
  const path = usePathname();
  const onNotes = path === '/notes';
  // Around the business, a photo is probably about that.
  const { business } = useBusinessChoice();
  const here = /^\/(business|tax)(\/|$)/.test(path) ? business?.id : undefined;
  const { plus, typing, hidden } = useCorner();
  // Some pictures of Home have a place for it, so that it covers nothing.
  const docked = useDocked() && path === '/home';
  const [open, setOpen] = useState<boolean | 'snap' | 'add'>(false);
  const [aim, setAim] = useState<Aim>({ kind: 'todo' });
  useAddOpener((next) => { if (next.kind === 'note' && !next.text) return setOpen(true); setAim(next); setOpen('add'); });
  const [note, setNote] = useState(empty);
  useEffect(() => offerNote(() => setOpen(true)), []);
  // From the shortcut on the phone's home screen.
  const asked = useGlobalSearchParams<{ note?: string }>().note;
  const [answered, setAnswered] = useState<string>();
  if (asked && asked !== answered) { setAnswered(asked); setOpen(true); }
  return (
    <>
      {typing || hidden || docked ? null : (
        <Animated.View entering={ZoomIn.duration(200)} exiting={ZoomOut.duration(150)} style={[styles.place, plus]}>
          <View ref={spot} collapsable={false}><Press accessibilityRole="button" accessibilityLabel="Quick note" onPress={() => { tick(); setOpen(true); }} style={[styles.button, accents.home.solid]}>
            <Icon name="plus" size={28} color={accents.home.on} />
          </Press></View>
        </Animated.View>
      )}
      {open === 'add' ? <AddSheet aim={aim} onClose={() => setOpen(false)} onSnap={() => setOpen('snap')} onNote={(body) => { setNote({ ...empty, body }); setOpen(true); }} /> : open === 'snap' ? <SnapSheet here={here} onClose={() => setOpen(false)} /> : open ? (
        <QuickNoteSheet note={note} onChange={setNote} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); setNote(empty); }}
          onSnap={() => setOpen('snap')}
          onElse={note.id ? undefined : () => { setAim({ kind: here ? 'work' : 'todo', text: note.body.trim() }); setNote(empty); setOpen('add'); }}
          seeAll={onNotes ? undefined : () => { setOpen(false); router.push('/notes'); }} />
      ) : null}
    </>
  );
}

const useStyles = themed((colors) => ({
  place: { position: 'absolute' },
  button: {
    width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
  },
}));
