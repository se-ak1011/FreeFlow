import { router, usePathname, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chips, Field, Sheet } from '@/components/forms';
import { themed } from '@/components/look';
import { Press } from '@/components/motion';
import { railWidth } from '@/components/tab-bar';
import { Button, Icon, T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { deleteQuickNote, saveQuickNote, type NoteValues } from './api';

export function QuickNoteSheet({ note, onChange, onClose, onSaved, canHide = true, seeAll }: {
  note: NoteValues;
  onChange: (note: NoteValues) => void;
  onClose: () => void;
  onSaved: () => void;
  /** Only whoever wrote a shared note can make it private. */
  canHide?: boolean;
  seeAll?: () => void;
}) {
  const { me, partner, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const { id, shared } = note;
  const body = note.body.trim();
  const save = async () => {
    if (!await act(() => saveQuickNote({ id, body, shared }, me.id, relationshipId))) return;
    success();
    onSaved();
  };
  return (
    <Sheet title={id ? 'Edit note' : 'Quick note'} onClose={onClose}>
      <Field label="What’s on your mind?" multiline autoFocus={!id} value={note.body} onChangeText={(v) => onChange({ ...note, body: v })} maxLength={4000} />
      {relationshipId && canHide ? (
        <Chips label="Who can see it?" value={shared} onChange={(v) => onChange({ ...note, shared: v })}
          options={[{ value: false, label: 'Only me' }, { value: true, label: partner ? `${partner.display_name} and me` : 'My partner and me' }]} />
      ) : <T kind="small">{shared ? 'You can both see this.' : 'Only you can see this.'}</T>}
      <Button label="Save note" busy={busy} disabled={!body} onPress={() => void save()} />
      {seeAll ? <Button label="See all notes" kind="plain" onPress={seeAll} /> : null}
      {id ? (
        <Button label="Delete note" kind="danger" onPress={() => confirm('Delete this note?', shared ? 'It will be removed for both of you.' : 'This can’t be undone.', 'Delete',
          async () => { if (await act(() => deleteQuickNote(id))) onSaved(); })} />
      ) : null}
    </Sheet>
  );
}

const size = 52;
const empty: NoteValues = { body: '', shared: false };

/** The + in the corner of every page but the settings, where it would cover things: next to the tabs, so it covers nothing, or floating where there are none. An unfinished note is still there when you open it again. */
export function QuickNoteButton() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { tones, tabs } = useLook();
  const inTabs = (useSegments() as string[]).includes('(tabs)');
  const path = usePathname();
  const onNotes = path === '/notes';
  const hidden = path === '/account' || path === '/look';
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(empty);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const listeners = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => listeners.forEach((l) => l.remove());
  }, []);
  // On the bar if it is there, in the corner otherwise.
  const onBar = inTabs && (tabs === 'bottom' || tabs === 'grouped');
  const right = onBar ? 10 : inTabs && tabs === 'right' ? (railWidth - size) / 2 : space.l;
  return (
    <>
      {typing || hidden ? null : (
        <Animated.View entering={ZoomIn.duration(200)} exiting={ZoomOut.duration(150)} style={[styles.place, { bottom: insets.bottom + (onBar ? 7 : inTabs && tabs === 'right' ? space.s : space.l), right: insets.right + right }]}>
          <Press accessibilityRole="button" accessibilityLabel="Quick note" onPress={() => { tick(); setOpen(true); }} style={[styles.button, tones.aubergine.solid]}>
            <Icon name="plus" size={28} color="#FFFFFF" />
          </Press>
        </Animated.View>
      )}
      {open ? (
        <QuickNoteSheet note={note} onChange={setNote} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); setNote(empty); }}
          seeAll={onNotes ? undefined : () => { setOpen(false); router.push('/notes'); }} />
      ) : null}
    </>
  );
}

const useStyles = themed((colors) => ({
  place: { position: 'absolute' },
  button: {
    width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(69, 26, 94, 0.35)',
  },
}));
