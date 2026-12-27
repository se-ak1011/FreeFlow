import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field, Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, IconButton, T, useAccent } from '@/components/ui';
import { birthdayText } from '@/features/profile/about';
import { useCouple } from '@/features/account/session';
import { linesOf } from '@/features/locked/lines';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { confirm, notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { success } from '@/lib/haptics';
import { photoText, pickPhoto } from '@/lib/photos';
import type { CodeType, WalletCard } from '@/lib/types';
import { space } from '@/theme';
import { deleteCard, deleteLoyalty, saveCard, saveLoyalty, type Inside } from './api';
import { endOf, guessType, isSquare, presets, readEnd } from './cards';
import { Code } from './code';
import { Scanner } from './scanner';

type Preset = (typeof presets)[number];

/** For the till. It needs no PIN, because it is only worth points. */
export function LoyaltySheet({ card, onEdit, onClose }: { card: WalletCard; onEdit?: () => void; onClose: () => void }) {
  const end = endOf(card, today());
  return (
    <Sheet title={card.title} onClose={onClose}>
      <Code code={card.code} type={card.code_type || 'code128'} />
      <T kind="small">{end ? `${end.text}. ` : ''}If it won’t scan, turn up the brightness of your screen.</T>
      {onEdit ? <Button kind="soft" icon="edit-2" label="Change it" onPress={onEdit} /> : null}
    </Sheet>
  );
}

export function LockedCardSheet({ card, inside, onEdit, onClose }: { card: WalletCard; inside: Inside; onEdit?: () => void; onClose: () => void }) {
  const accent = useAccent();
  const [copied, setCopied] = useState(-1);
  const end = endOf(card, today());
  const lines = [...(inside.number ? [{ text: inside.number, copy: inside.number }] : []), ...linesOf(inside.notes)];
  return (
    <Sheet title={card.title} onClose={onClose}>
      {end ? <T kind="small">{end.text}</T> : null}
      {lines.map(({ text, copy }, i) => (
        <Press key={i} accessibilityRole="button" accessibilityLabel={`Copy ${text}`} onPress={async () => { if (await Clipboard.setStringAsync(copy)) { success(); setCopied(i); } }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 48, paddingHorizontal: space.m, paddingVertical: space.s, borderRadius: 14, backgroundColor: accent.soft }}>
          <T style={{ flex: 1 }} strong={!i && Boolean(inside.number)} size={!i && inside.number ? 20 : undefined}>{text}</T>
          <Icon name={copied === i ? 'check' : 'copy'} size={17} color={accent.strong} />
        </Press>
      ))}
      {lines.length ? <T kind="small">Tap a line to copy it.</T> : null}
      {inside.photos.map((uri, i) => <Image key={i} source={{ uri }} cachePolicy="none" accessibilityLabel={`Photo ${i + 1} of ${card.title}`} contentFit="contain" style={{ width: '100%', aspectRatio: 1.5, borderRadius: 14 }} />)}
      {onEdit ? <Button kind="soft" icon="edit-2" label="Change it" onPress={onEdit} /> : null}
    </Sheet>
  );
}

/** Who else may see it, and until when it lasts: the same for every card. */
function Rest({ shared, onShared, end, onEnd }: { shared: boolean; onShared: (v: boolean) => void; end: string; onEnd: (v: string) => void }) {
  const { sharing } = useCouple();
  return (
    <>
      <Field label="Until when? (optional)" placeholder="3 May 2031" value={end} onChangeText={onEnd} maxLength={30} />
      {end.trim() && !readEnd(end) ? <T kind="small">Write it as day, month and year, such as 3 May 2031.</T> : null}
      {sharing.length ? <Chips label="Who can see it?" value={shared} onChange={onShared} options={sharing} /> : null}
    </>
  );
}
const endText = (day: string | null | undefined) => (day ? birthdayText(day) : '');
const badEnd = (end: string) => Boolean(end.trim()) && !readEnd(end);

export function LoyaltyForm({ card, onClose }: { card?: WalletCard; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const [title, setTitle] = useState(card?.title ?? '');
  const [code, setCode] = useState(card?.code ?? '');
  const [type, setType] = useState<CodeType | null>(card?.code_type || null);
  const [shared, setShared] = useState(Boolean(card?.relationship_id));
  const [end, setEnd] = useState(endText(card?.expires_on));
  const [scanning, setScanning] = useState(!card);
  const { act, busy } = useAction();
  const text = code.trim();
  const looks = type ?? guessType(text);
  const save = async () => {
    if (await act(() => saveLoyalty({ id: card?.id, title: title.trim(), code: text, code_type: looks, expires_on: readEnd(end), relationship_id: shared ? relationshipId : null }))) { success(); onClose(); }
  };
  return (
    <Sheet title={card ? 'Change this card' : 'New loyalty card'} onClose={onClose}>
      {scanning ? <Scanner onClose={() => setScanning(false)} onCode={(found, kind) => { setCode(found); setType(kind); setScanning(false); }} /> : (
        <>
          {text ? <Code code={text} type={looks} /> : null}
          <Field label="Which shop?" value={title} onChangeText={setTitle} maxLength={80} />
          <Field label="Number on the card" value={code} onChangeText={(v) => { setCode(v); setType(null); }} maxLength={2000} autoCapitalize="none" autoCorrect={false} />
          {text ? <Chips label="What does the code look like?" value={isSquare(looks)} onChange={(square) => setType(square === isSquare(looks) ? looks : square ? 'qr' : guessType(text))} options={[{ value: false, label: 'Stripes' }, { value: true, label: 'A square' }]} /> : null}
          <Button kind="plain" icon="camera" label="Scan the card" onPress={() => setScanning(true)} />
          <Rest shared={shared} onShared={setShared} end={end} onEnd={setEnd} />
          <Button label="Save" busy={busy} disabled={!title.trim() || !text || badEnd(end)} onPress={() => void save()} />
          {card ? <Button kind="danger" label="Delete" onPress={() => confirm('Delete this card?', 'This can’t be undone.', 'Delete', () => void act(() => deleteLoyalty(card.id)).then((ok) => { if (ok) onClose(); }))} /> : null}
        </>
      )}
    </Sheet>
  );
}

export function LockedForm({ pin, preset, card, inside, onClose }: { pin: string; preset?: Preset; card?: WalletCard; inside?: Inside; onClose: () => void }) {
  const [title, setTitle] = useState(card?.title ?? preset?.title ?? '');
  const [draft, setDraft] = useState<Inside>(inside ?? { number: '', notes: '', photos: [] });
  const [shared, setShared] = useState(Boolean(card?.relationship_id));
  const [end, setEnd] = useState(endText(card?.expires_on));
  const { act, busy } = useAction();
  const kind = card?.kind ?? preset!.kind;
  const add = async (from: 'camera' | 'library') => {
    try { const photo = await pickPhoto(from); if (photo) { const text = await photoText(photo); setDraft((d) => ({ ...d, photos: [...d.photos, text] })); } } catch (error) { notify(errorMessage(error)); }
  };
  const save = async () => {
    if (await act(() => saveCard(pin, { id: card?.id, kind, title: title.trim(), expires_on: readEnd(end), shared }, { ...draft, number: draft.number.trim(), notes: draft.notes.trim() }))) { success(); onClose(); }
  };
  return (
    <Sheet title={card ? 'Change this card' : preset!.name} onClose={onClose}>
      <Field label="What is it?" hint="This shows without the PIN, so leave numbers out." value={title} onChangeText={setTitle} maxLength={80} />
      <Field label={preset?.number ?? 'Number'} value={draft.number} onChangeText={(number) => setDraft({ ...draft, number })} maxLength={200} autoCapitalize="characters" autoCorrect={false} autoComplete="off" />
      <Field label="Anything else" multiline value={draft.notes} onChangeText={(notes) => setDraft({ ...draft, notes })} maxLength={4000} placeholder="Phone: …" autoCorrect={false} autoComplete="off" style={{ minHeight: 56 }} />
      {draft.photos.map((uri, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <Image source={{ uri }} cachePolicy="none" accessibilityLabel={`Photo ${i + 1}`} style={{ width: 96, height: 64, borderRadius: 10 }} />
          <T style={{ flex: 1 }}>{`Photo ${i + 1}`}</T>
          <IconButton name="trash-2" label={`Remove photo ${i + 1}`} onPress={() => setDraft({ ...draft, photos: draft.photos.filter((_, n) => n !== i) })} />
        </View>
      ))}
      {draft.photos.length < 3 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          <Button small kind="soft" icon="camera" label="Take a photo" onPress={() => void add('camera')} />
          <Button small kind="soft" icon="image" label="Choose a picture" onPress={() => void add('library')} />
        </View>
      ) : null}
      <Rest shared={shared} onShared={setShared} end={end} onEnd={setEnd} />
      <Button label="Save" busy={busy} disabled={!title.trim() || badEnd(end) || !(draft.number.trim() || draft.notes.trim() || draft.photos.length)} onPress={() => void save()} />
      {card ? <Button kind="danger" label="Delete" onPress={() => confirm('Delete this card?', 'This can’t be undone.', 'Delete', () => void act(() => deleteCard(pin, card.id)).then((ok) => { if (ok) onClose(); }))} /> : null}
    </Sheet>
  );
}
