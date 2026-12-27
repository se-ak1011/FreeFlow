import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { AppState, useWindowDimensions, View } from 'react-native';
import { Field } from '@/components/forms';
import { Button, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useMarkSeen } from '@/features/news/api';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { success, tick } from '@/lib/haptics';
import { pickPhoto, useSecretPhoto } from '@/lib/photos';
import type { Reward } from '@/lib/types';
import { radius, space } from '@/theme';
import type { RewardDraft } from './rewards';

/** What someone earned with a to-do. Nothing of it shows until they open it, and the photo asks once more. */
export function Surprise({ reward, onClose }: { reward: Reward; onClose: () => void }) {
  const { nameOf } = useCouple();
  const seen = useMarkSeen();
  const [open, setOpen] = useState(false);
  return (
    <>
      <T>{`${nameOf(reward.made_by)} hid this in “${reward.task?.title ?? 'a to-do'}”, for you.`}</T>
      {open ? (
        <>
          {reward.words ? <T size={19}>{reward.words}</T> : null}
          {reward.photo_path ? <Secret path={reward.photo_path} /> : null}
          <Button kind="soft" label="Close" onPress={onClose} />
        </>
      ) : <Button icon="gift" label="Open it" onPress={() => { success(); void seen([reward.id]); setOpen(true); }} />}
    </>
  );
}

/** A photo that covers itself again when the app isn't in front, so it doesn't show between other apps. */
function Secret({ path }: { path: string }) {
  const { width, height } = useWindowDimensions();
  const accent = useAccent();
  const [shown, setShown] = useState(false);
  const source = useSecretPhoto(shown ? path : null);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => { if (state !== 'active') setShown(false); });
    return () => listener.remove();
  }, []);
  return (
    <View style={{ gap: space.m }}>
      {shown ? (
        <View style={{ height: Math.min(height * 0.5, width * 1.25), borderRadius: radius.m, overflow: 'hidden', backgroundColor: accent.soft }}>
          {source ? <Image source={source} cachePolicy="none" style={{ flex: 1 }} contentFit="contain" accessibilityLabel="The photo" /> : null}
        </View>
      ) : null}
      <Button kind={shown ? 'soft' : 'solid'} icon={shown ? 'eye-off' : 'eye'} label={shown ? 'Cover the photo' : 'Show the photo'} onPress={() => { tick(); setShown(!shown); }} />
    </View>
  );
}

/** For whoever hides something, while they write the to-do. */
export function SurpriseFields({ value, onChange }: { value: RewardDraft; onChange: (value: RewardDraft) => void }) {
  const { partnerName } = useCouple();
  const accent = useAccent();
  const kept = useSecretPhoto(value.photo ? null : value.path);
  const source = value.photo ? { uri: value.photo.uri } : kept;
  const has = Boolean(value.photo || value.path);
  const choose = async (from: 'camera' | 'library') => {
    try {
      const photo = await pickPhoto(from);
      if (photo) onChange({ ...value, photo });
    } catch (error) { notify(errorMessage(error)); }
  };
  return (
    <View style={{ gap: space.m, padding: space.m, borderRadius: radius.m, backgroundColor: accent.soft }}>
      <Field label={`A secret surprise for ${partnerName}`} hint={`${partnerName} won’t know it’s here. It opens only if ${partnerName} is the one who does this.`}
        placeholder="A foot rub tonight" value={value.words} onChangeText={(words) => onChange({ ...value, words })} maxLength={1000} multiline style={{ minHeight: 60 }} />
      {has ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <View style={{ width: 72, height: 72, borderRadius: radius.s, overflow: 'hidden', backgroundColor: accent.fill }}>
            {source ? <Image source={source} cachePolicy="none" style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Your photo" /> : null}
          </View>
          <Button small kind="soft" icon="x" label="Take the photo out" onPress={() => onChange({ ...value, photo: null, path: null })} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          <Button small icon="image" label="Add a photo" onPress={() => void choose('library')} />
          <Button small icon="camera" label="Take one" onPress={() => void choose('camera')} />
        </View>
      )}
    </View>
  );
}
