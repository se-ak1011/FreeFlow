import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { More } from '@/components/board';
import { Button, Card, Screen, T } from '@/components/ui';
import { usePremium } from '@/components/premium';
import { useCouple } from '@/features/account/session';
import { FlowChat } from '@/features/flow/chat';
import { aboutFields, birthdayText, filledIn, ideaStarters, theirLabel } from '@/features/profile/about';
import { useAbouts } from '@/features/profile/api';
import { PartnerNotesCard } from '@/features/profile/partner-notes';
import { communicationProfiles } from '@/features/us/api';
import { profileFields } from '@/features/us/content';
import { useLive } from '@/lib/data';
import type { AboutMe, CommunicationProfile } from '@/lib/types';
import { space } from '@/theme';

const Line = ({ label, text }: { label: string; text: string }) => <View><T kind="label">{label}</T><T>{text}</T></View>;

/** One of you: who they are, and folded away underneath how they talk and listen. */
function Person({ id, name, mine, about, profile }: { id: string; name: string; mine: boolean; about?: AboutMe; profile?: CommunicationProfile }) {
  const { settings } = useCouple();
  const [asking, setAsking] = useState(false);
  const premium = usePremium().flow;
  const filled = about ? aboutFields.filter((f) => about[f.key]) : [];
  const talks = profileFields.filter((f) => profile?.[f.key]);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l }}>
        <Avatar id={id} size={76} />
        <View style={{ flex: 1 }}>
          <T kind="heading">{name}</T>
          {about?.birthday ? <T kind="small">{birthdayText(about.birthday)}</T> : null}
        </View>
      </View>
      {filled.map((f) => <Line key={f.key} label={mine ? f.label : theirLabel(f.label)} text={about![f.key]} />)}
      {about?.breaks.length ? <Line label="Small things to enjoy" text={about.breaks.join(', ')} /> : null}
      {filled.length || about?.birthday ? null : <T kind="small">{mine ? 'Who are you? Your birthday, hobbies, what you love…' : `${name} hasn’t written anything yet.`}</T>}
      {mine ? <Button kind={filledIn(about).done ? 'soft' : 'solid'} icon="edit-2" label={filledIn(about).done ? 'Edit your profile' : 'Create your profile'} onPress={() => router.push('/about')} />
        : filled.length && !settings.style.flow?.off ? <Button kind="soft" icon="gift" premium={premium} label="Present ideas with Flow" onPress={() => setAsking(true)} /> : null}
      {talks.length || mine ? (
        <More label={mine ? 'How you talk, listen and handle conflict' : `How ${name} talks, listens and handles conflict`}>
          {talks.map((f) => <Line key={f.key} label={f.label} text={profile![f.key]} />)}
          {mine ? <Button kind="soft" icon="message-square" label={talks.length ? 'Edit how you communicate' : 'Describe how you communicate'} onPress={() => router.push('/us/profiles/edit')} /> : null}
        </More>
      ) : null}
      {asking ? <FlowChat path="/us/profiles" first={ideaStarters(`for ${name}`)} onClose={() => setAsking(false)} /> : null}
    </Card>
  );
}

export default function Profiles() {
  const { me, partner } = useCouple();
  const abouts = useAbouts();
  const profiles = useLive(['profiles'], communicationProfiles);
  const of = (id: string) => ({ id, about: abouts.data?.find((a) => a.user_id === id), profile: profiles.data?.find((p) => p.user_id === id) });
  return (
    <Screen title="Profiles" audience={partner ? 'You can read each other’s. Only you can edit yours.' : 'Your own opens to your partner once they join'} loads={[abouts, profiles]}>
      <Person {...of(me.id)} name={me.display_name} mine />
      {partner ? <Person {...of(partner.id)} name={partner.display_name} mine={false} /> : null}
      <PartnerNotesCard />
    </Screen>
  );
}
