import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Card, Empty, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { communicationProfiles } from '@/features/us/api';
import { profileFields } from '@/features/us/content';
import { useLive } from '@/lib/data';
import type { CommunicationProfile } from '@/lib/types';

function Answers({ profile }: { profile: CommunicationProfile }) {
  return (
    <Card>
      {profileFields.filter((f) => profile[f.key]).map((f) => (
        <View key={f.key}><T kind="label">{f.label}</T><T>{profile[f.key]}</T></View>
      ))}
    </Card>
  );
}

export default function Profiles() {
  const { me, partner } = useCouple();
  const profiles = useLive(['profiles'], communicationProfiles);
  const filled = (id?: string) => profiles.data?.find((p) => p.user_id === id && profileFields.some((f) => p[f.key]));
  const mine = filled(me.id);
  const theirs = filled(partner?.id);
  return (
    <Screen title="Communication profiles" audience="You can read each other’s. Only you can edit yours." loads={[profiles]}>
      <Section title="You">
        {mine ? <Answers profile={mine} /> : <Empty text="Describe how you talk, listen and handle conflict, in your own words." />}
        <Button label={mine ? 'Edit your profile' : 'Create your profile'} icon="edit-2" kind={mine ? 'soft' : 'solid'} onPress={() => router.push('/us/profiles/edit')} />
      </Section>
      <Section title={partner?.display_name ?? 'Your partner'}>
        {theirs ? <Answers profile={theirs} /> : <Empty text={partner ? `${partner.display_name} hasn’t written a profile yet.` : 'Their profile appears here once they join.'} />}
      </Section>
    </Screen>
  );
}
