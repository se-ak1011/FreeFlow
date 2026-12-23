import { router } from 'expo-router';
import { useState } from 'react';
import { Field } from '@/components/forms';
import { Button, Screen } from '@/components/ui';
import { useUnsavedGuard } from '@/components/unsaved';
import { useCouple } from '@/features/account/session';
import { communicationProfiles, saveCommunicationProfile } from '@/features/us/api';
import { profileFields } from '@/features/us/content';
import { useAction, useLive } from '@/lib/data';
import type { ProfileField } from '@/lib/types';

export default function EditProfile() {
  const { me, partnerName } = useCouple();
  const profiles = useLive(['profiles'], communicationProfiles);
  const saved = profiles.data?.find((p) => p.user_id === me.id);
  const [edits, setEdits] = useState<Partial<Record<ProfileField, string>>>({});
  const { act, busy } = useAction();
  const leaveOnPurpose = useUnsavedGuard(Object.keys(edits).length > 0);
  const value = (key: ProfileField) => edits[key] ?? saved?.[key] ?? '';

  const save = async () => {
    const fields = Object.fromEntries(profileFields.map(({ key }) => [key, value(key).trim()])) as Record<ProfileField, string>;
    if (await act(() => saveCommunicationProfile(me.id, fields))) {
      leaveOnPurpose();
      router.back();
    }
  };
  return (
    <Screen title="Your profile" audience={`Visible to ${partnerName} and used by the interpreter`} loads={[profiles]}>
      {profileFields.map((f) => (
        <Field key={f.key} label={f.label} hint={f.hint} multiline value={value(f.key)} maxLength={2000}
          onChangeText={(v) => setEdits((e) => ({ ...e, [f.key]: v }))} />
      ))}
      <Button label="Save profile" busy={busy} onPress={save} />
    </Screen>
  );
}
