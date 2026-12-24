import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { Chips, Field, Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { PinPad } from '@/components/pin-pad';
import { Button, Card, Empty, Icon, List, Row, Screen, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { deleteNote, hasPin, openNotes, saveNote, setPin, type LockedNote } from '@/features/locked/api';
import { linesOf } from '@/features/locked/lines';
import { useLive } from '@/lib/data';
import { confirm, notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';

/** Long enough to fetch a code from another app, short enough for a phone left on the table. */
const away = 60_000;
type Draft = Omit<LockedNote, 'id' | 'mine'> & { id?: string; mine: boolean };

/** What is open is only here, so that leaving the page locks it. */
export default function LockedNotes() {
  const pinned = useLive(['locked-pin'], hasPin);
  const [open, setOpen] = useState<{ pin: string; notes: LockedNote[] } | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [covered, setCovered] = useState(false);
  const left = useRef(0);
  useFocusEffect(useCallback(() => () => setOpen(null), []));
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      // Keeps the notes out of the overview of open apps.
      setCovered(state !== 'active');
      if (state !== 'active') left.current ||= Date.now();
      else {
        if (left.current && Date.now() - left.current > away) setOpen(null);
        left.current = 0;
      }
    });
    return () => listener.remove();
  }, []);

  if (covered) return <Screen title="Locked notes"><View /></Screen>;
  if (open) return <Opened {...open} onChange={(notes) => setOpen({ ...open, notes })} onLock={() => { tick(); setOpen(null); }} />;
  const starting = pinned.data === false;
  return (
    <>
      <Screen title="Locked notes" loads={[pinned]}>
        {starting ? (
          <Card>
            <T>A notepad for passwords, codes and numbers. It opens with a PIN of your own, and what you write in it is scrambled before it is stored.</T>
            <T kind="small">Each note is for you alone, or for both of you. Your partner opens the shared ones with their own PIN.</T>
            <Button label="Choose my PIN" icon="lock" onPress={() => setChoosing(true)} />
          </Card>
        ) : (
          <View style={{ gap: space.l, paddingTop: space.l }}>
            <T style={{ textAlign: 'center' }}>Type your PIN.</T>
            <PinPad onDone={async (pin) => {
              try { setOpen({ pin, notes: await openNotes(pin) }); success(); return null; } catch (error) { return errorMessage(error); }
            }} />
            <Button kind="plain" label="Forgot or change my PIN" onPress={() => setChoosing(true)} />
          </View>
        )}
      </Screen>
      {choosing ? <ChoosePin onClose={() => setChoosing(false)} onDone={(pin, notes) => { setChoosing(false); setOpen({ pin, notes }); success(); void pinned.refetch(); }} /> : null}
    </>
  );
}

/** Twice, so a slip doesn't lock you out, and then the password, so it takes more than a phone that lies around. */
function ChoosePin({ onDone, onClose }: { onDone: (pin: string, notes: LockedNote[]) => void; onClose: () => void }) {
  const [first, setFirst] = useState('');
  const [pin, setChosen] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { onDone(pin, await setPin(password, pin)); } catch (error) { notify(errorMessage(error)); setBusy(false); }
  };
  if (pin) {
    return (
      <Sheet title="Is it you?" onClose={onClose}>
        <T>Type the password you sign in to Free-Flow with. You only need it when you choose a PIN.</T>
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
        <Button label="Use this PIN" busy={busy} disabled={!password} onPress={() => void save()} />
      </Sheet>
    );
  }
  return (
    <Sheet title={first ? 'Once more' : 'Choose a PIN'} onClose={onClose}>
      <T>{first ? 'Type the same four digits again.' : 'Four digits that others don’t know.'}</T>
      <PinPad key={first ? 'again' : 'first'} onDone={async (next) => {
        if (!first) setFirst(next);
        else if (next === first) setChosen(next);
        else { setFirst(''); notify('Those weren’t the same. Choose your PIN again.'); }
        return null;
      }} />
    </Sheet>
  );
}

function Opened({ pin, notes, onChange, onLock }: { pin: string; notes: LockedNote[]; onChange: (notes: LockedNote[]) => void; onLock: () => void }) {
  const { partner, partnerName } = useCouple();
  const [reading, setReading] = useState<LockedNote | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);
  return (
    <>
      <Screen title="Locked notes" action={<Button small kind="soft" icon="lock" label="Lock" onPress={onLock} />}>
        <Button label="New locked note" icon="plus" onPress={() => setEditing({ title: '', body: '', shared: false, mine: true })} />
        {notes.length ? (
          <List>
            {notes.map((n) => <Row key={n.id} icon={n.shared ? 'users' : 'lock'} tone={n.shared ? 'violet' : 'indigo'} title={n.title} detail={n.shared ? `You and ${partner ? partnerName : 'your partner'}` : 'Only you'} onPress={() => setReading(n)} />)}
          </List>
        ) : <Empty text="The Wi-Fi code, the bank, the alarm: write it down once and stop looking for it." />}
        <T kind="small">It locks when you leave this page, or after a minute in another app.</T>
      </Screen>
      {reading ? <Reading note={reading} onClose={() => setReading(null)} onEdit={() => { setEditing(reading); setReading(null); }} /> : null}
      {editing ? <Editing pin={pin} start={editing} onClose={() => setEditing(null)} onSaved={(next) => { onChange(next); setEditing(null); }} /> : null}
    </>
  );
}

function Reading({ note, onClose, onEdit }: { note: LockedNote; onClose: () => void; onEdit: () => void }) {
  const accent = useAccent();
  const [copied, setCopied] = useState(-1);
  return (
    <Sheet title={note.title} onClose={onClose}>
      <View style={{ gap: space.s }}>
        {linesOf(note.body).map(({ text, copy }, i) => (
          <Press key={i} accessibilityRole="button" accessibilityLabel={`Copy ${text}`} onPress={async () => { if (await Clipboard.setStringAsync(copy)) { success(); setCopied(i); } }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 48, paddingHorizontal: space.m, paddingVertical: space.s, borderRadius: 14, backgroundColor: accent.soft }}>
            <T style={{ flex: 1 }}>{text}</T>
            {copied === i ? <T kind="small" size={13} color={accent.strong}>Copied</T> : null}
            <Icon name={copied === i ? 'check' : 'copy'} size={17} color={accent.strong} />
          </Press>
        ))}
      </View>
      {note.body.trim() ? <T kind="small">Tap a line to copy it.</T> : null}
      <Button kind="soft" icon="edit-2" label="Change it" onPress={onEdit} />
    </Sheet>
  );
}

function Editing({ pin, start, onClose, onSaved }: { pin: string; start: Draft; onClose: () => void; onSaved: (notes: LockedNote[]) => void }) {
  const { partner, relationshipId } = useCouple();
  const [note, setNote] = useState(start);
  const [busy, setBusy] = useState(false);
  const { id, title, body, shared, mine } = note;
  const change = async (what: () => Promise<LockedNote[]>) => {
    setBusy(true);
    try { onSaved(await what()); success(); } catch (error) { notify(errorMessage(error)); setBusy(false); }
  };
  return (
    <Sheet title={id ? 'Edit locked note' : 'New locked note'} onClose={onClose}>
      <Field label="What is it for?" value={title} onChangeText={(v) => setNote({ ...note, title: v })} maxLength={200} placeholder="Wi-Fi at home" autoComplete="off" />
      <Field label="Passwords, codes, numbers" multiline value={body} onChangeText={(v) => setNote({ ...note, body: v })} maxLength={10000} placeholder={'Name: OurHome\nPassword: …'}
        autoCapitalize="none" autoCorrect={false} autoComplete="off" spellCheck={false} style={{ minHeight: 120 }} />
      {relationshipId && (mine || !shared) ? (
        <Chips label="Who can open it?" value={shared} onChange={(v) => setNote({ ...note, shared: v })}
          options={[{ value: false, label: 'Only me' }, { value: true, label: partner ? `${partner.display_name} and me` : 'My partner and me' }]} />
      ) : null}
      <Button label="Save" busy={busy} disabled={!title.trim()} onPress={() => void change(() => saveNote(pin, { id, title: title.trim(), body: body.trim(), shared }))} />
      {id ? (
        <Button kind="danger" label="Delete" onPress={() => confirm('Delete this note?', shared ? 'It will be removed for both of you.' : 'This can’t be undone.', 'Delete', () => void change(() => deleteNote(pin, id)))} />
      ) : null}
    </Sheet>
  );
}
