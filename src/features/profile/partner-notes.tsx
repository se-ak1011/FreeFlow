import { useState } from 'react';
import { View } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { usePremium } from '@/components/premium';
import { Button, Card, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { FlowChat } from '@/features/flow/chat';
import { useAction } from '@/lib/data';
import { success } from '@/lib/haptics';
import type { PartnerNotes } from '@/lib/types';
import { aboutFields, birthdayText, ideaStarters, noNotes, readBirthday, theirLabel } from './about';
import { savePartnerNotes } from './api';

/** What helps to find a present comes first. */
const order = ['wishes', 'loves', 'hobbies', 'food', 'sizes', 'avoid', 'job', 'bio'];
const fields = [...aboutFields].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));

/** What you know about your partner, for you alone. It works before they join, and stays next to what they write themselves. */
export function PartnerNotesCard() {
  const { partner, partnerName, notes, settings } = useCouple();
  const premium = usePremium().flow;
  const [open, setOpen] = useState<'edit' | 'ask' | null>(null);
  const known = notes ? fields.filter((f) => notes[f.key]) : [];
  const some = known.length > 0 || Boolean(notes?.birthday);
  return (
    <Card>
      <T kind="heading">{partner ? `Your own notes about ${partnerName}` : notes?.name ? notes.name : 'About your partner'}</T>
      {notes?.birthday && !partner ? <T kind="small">{birthdayText(notes.birthday)}</T> : null}
      {known.map((f) => <View key={f.key}><T kind="label">{theirLabel(f.label)}</T><T>{notes![f.key]}</T></View>)}
      <T kind="small">{some ? 'Only you ever see this.' : 'Their birthday, sizes, what they love. Only you ever see it. It helps with presents, and the birthday goes in your calendar.'}</T>
      <Button kind="soft" icon="edit-2" label={some ? 'Change your notes' : 'Write something down'} onPress={() => setOpen('edit')} />
      {some && !partner && !settings.style.flow?.off ? <Button kind="soft" icon="gift" premium={premium} label="Present ideas with Flow" onPress={() => setOpen('ask')} /> : null}
      {open === 'edit' ? <NotesSheet onClose={() => setOpen(null)} /> : null}
      {open === 'ask' ? <FlowChat path="/us/profiles" first={ideaStarters(`for ${partnerName}`)} onClose={() => setOpen(null)} /> : null}
    </Card>
  );
}

function NotesSheet({ onClose }: { onClose: () => void }) {
  const { partner, partnerName, notes } = useCouple();
  const [draft, setDraft] = useState<PartnerNotes>(notes ?? noNotes);
  const [born, setBorn] = useState(birthdayText(draft.birthday));
  const { act, busy } = useAction();
  const birthday = born.trim() ? readBirthday(born, new Date().getFullYear()) : '';
  const save = async () => {
    const words = Object.fromEntries(aboutFields.map(({ key }) => [key, draft[key].trim()]));
    if (await act(() => savePartnerNotes({ ...draft, ...words, name: draft.name.trim(), birthday: birthday ?? '' }))) { success(); onClose(); }
  };
  return (
    <Sheet title={partner ? `Your notes about ${partnerName}` : 'About your partner'} onClose={onClose}>
      <T kind="small">Fill in what you like. They never see it, also not once they use the app.</T>
      {partner ? null : <Field label="Their name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={60} />}
      <Field label="Birthday" placeholder="14 May 1990" hint="You can leave out the year." value={born} onChangeText={setBorn} maxLength={30} />
      {birthday === null ? <T kind="small">Write it as day, month and year, such as 14 May 1990.</T> : null}
      {fields.map((f) => <Field key={f.key} label={theirLabel(f.label)} multiline value={draft[f.key]} maxLength={1000} onChangeText={(v) => setDraft({ ...draft, [f.key]: v })} style={{ minHeight: 56 }} />)}
      <Button label="Save" busy={busy} disabled={birthday === null} onPress={() => void save()} />
    </Sheet>
  );
}
