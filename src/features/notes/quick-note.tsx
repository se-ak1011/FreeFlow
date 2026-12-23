import { router, usePathname, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chips, Field, Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import { success, tick } from '@/lib/haptics';
import { colors, space } from '@/theme';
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

const empty: NoteValues = { body: '', shared: false };

/** The + in the corner of every page: next to the tabs, so it covers nothing, or floating where there are none. An unfinished note is still there when you open it again. */
export function QuickNoteButton() {
  const insets = useSafeAreaInsets();
  const { tones } = useLook();
  const inTabs = (useSegments() as string[]).includes('(tabs)');
  const onNotes = usePathname() === '/notes';
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(empty);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const listeners = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => listeners.forEach((l) => l.remove());
  }, []);
  return (
    <>
      {typing ? null : (
        <Animated.View entering={ZoomIn.duration(200)} exiting={ZoomOut.duration(150)} style={[styles.place, { bottom: insets.bottom + (inTabs ? 7 : space.l), right: inTabs ? 10 : space.l }]}>
          <Press accessibilityRole="button" accessibilityLabel="Quick note" onPress={() => { tick(); setOpen(true); }} style={[styles.button, { backgroundColor: tones.aubergine.strong }]}>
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

const styles = StyleSheet.create({
  place: { position: 'absolute' },
  button: {
    width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(69, 26, 94, 0.35)',
  },
});
