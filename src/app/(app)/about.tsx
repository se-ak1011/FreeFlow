import { useState } from 'react';
import type { ImagePickerAsset } from 'expo-image-picker';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { QuickAdd } from '@/components/board';
import { Field, Picks } from '@/components/forms';
import { Button, Card, Screen, T } from '@/components/ui';
import { useUnsavedGuard } from '@/components/unsaved';
import { useCouple } from '@/features/account/session';
import { favourites } from '@/features/busy/ideas';
import { aboutFields, birthdayText, noAbout, readBirthday } from '@/features/profile/about';
import { saveAbout, useAbouts } from '@/features/profile/api';
import { useAction } from '@/lib/data';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { success } from '@/lib/haptics';
import { pickPhoto } from '@/lib/photos';
import type { AboutMe } from '@/lib/types';
import { space } from '@/theme';

/** Your name, your face and who you are. Everything but the name is up to you. */
export default function About() {
  const { me, partner, couple } = useCouple();
  const loaded = useAbouts();
  const saved = loaded.data?.find((a) => a.user_id === me.id) ?? noAbout(me.id);
  const [name, setName] = useState(me.display_name);
  const [edits, setEdits] = useState<Partial<AboutMe>>({});
  const [photo, setPhoto] = useState<ImagePickerAsset | null | undefined>(undefined);
  const [born, setBorn] = useState<string | null>(null);
  const { act, busy } = useAction();
  const goBack = useUnsavedGuard(Object.keys(edits).length > 0 || photo !== undefined || born !== null || name !== me.display_name);
  const about = { ...saved, ...edits };
  const typed = born ?? birthdayText(saved.birthday);
  const birthday = born === null ? saved.birthday : born.trim() ? readBirthday(born, new Date().getFullYear()) : '';
  const set = (values: Partial<AboutMe>) => setEdits((e) => ({ ...e, ...values }));
  const choose = async (from: 'camera' | 'library') => { try { setPhoto(await pickPhoto(from, true) ?? photo); } catch (error) { notify(errorMessage(error)); } };
  const save = async () => {
    const words = Object.fromEntries(aboutFields.map(({ key }) => [key, about[key].trim()]));
    if (await act(() => saveAbout(me, name.trim(), { ...about, ...words, photo_path: saved.photo_path, birthday: birthday ?? '' }, photo))) { success(); goBack(); }
  };
  const shown = photo ? photo.uri : photo;
  return (
    <Screen title="About you" audience={!couple ? 'Only you can see this. Fill in what you like.' : partner ? `${partner.display_name} can read this. Fill in what you like.` : 'Your partner can read this once they join. Fill in what you like.'} loads={[loaded]}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l }}>
          <Avatar id={me.id} size={92} fresh={shown} />
          <View style={{ flex: 1, gap: space.s, alignItems: 'flex-start' }}>
            <Button small kind="soft" icon="image" label="Choose a photo" onPress={() => void choose('library')} />
            <Button small kind="soft" icon="camera" label="Take one" onPress={() => void choose('camera')} />
            {photo || (photo === undefined && saved.photo_path) ? <Button small kind="plain" label="No photo" onPress={() => setPhoto(saved.photo_path ? null : undefined)} /> : null}
          </View>
        </View>
        <Field label="Name" value={name} onChangeText={setName} maxLength={60} />
        <Field label="Birthday" hint={couple ? 'It goes in both your calendars. You can leave out the year.' : 'It goes in your calendar. You can leave out the year.'} placeholder="14 May 1990" value={typed} onChangeText={setBorn} maxLength={30} />
        {birthday === null ? <T kind="small">Write it as day, month and year, such as 14 May 1990.</T> : null}
      </Card>
      <Card>
        {aboutFields.map((f) => <Field key={f.key} label={f.label} hint={f.hint} multiline value={about[f.key]} maxLength={1000} onChangeText={(v) => set({ [f.key]: v })} style={{ minHeight: 60 }} />)}
      </Card>
      <Card>
        <T kind="label">Small things you enjoy</T>
        <T kind="small">When you’re doing something you don’t enjoy, or waiting for it, you get one of these.</T>
        <Picks options={[...favourites, ...about.breaks.filter((b) => !favourites.includes(b))].map((value) => ({ value, label: value }))} values={about.breaks} onChange={(breaks) => set({ breaks })} />
        <QuickAdd label="Something else" name="Another small thing you enjoy" maxLength={80} onAdd={async (text) => { if (!about.breaks.includes(text)) set({ breaks: [...about.breaks, text].slice(-40) }); return true; }} />
      </Card>
      <Button label="Save" busy={busy} disabled={!name.trim() || birthday === null} onPress={() => void save()} />
    </Screen>
  );
}
