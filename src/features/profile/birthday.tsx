import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Card, Icon, IconButton, T, useAccent } from '@/components/ui';
import { usePremium } from '@/components/premium';
import { useCouple } from '@/features/account/session';
import { newEvent, type EventDraft } from '@/features/calendar/sheets';
import { FlowChat } from '@/features/flow/chat';
import { useMarkSeen, useSeen } from '@/features/news/api';
import { addDays, dayLabel, today } from '@/lib/dates';
import { space } from '@/theme';
import { aboutFields, birthdaysBetween, ideaStarters, soonBirthday } from './about';
import { useAbout } from './api';

/** What helps to find a present, from their own words. */
const helpful = ['wishes', 'loves', 'hobbies', 'food', 'sizes', 'avoid'];
export function PresentFacts({ id }: { id: string }) {
  const colors = useColors();
  const about = useAbout(id);
  const facts = helpful.flatMap((key) => { const f = aboutFields.find((x) => x.key === key)!; return about?.[f.key] ? [{ ...f, text: about[f.key] }] : []; });
  return facts.length ? facts.map((f) => <View key={f.key}><T kind="label">{theirLabel(f.label)}</T><T kind="small" color={colors.ink}>{f.text}</T></View>)
    : <T kind="small">Their profile doesn’t say much yet, so there’s nothing here to go by.</T>;
}
/** The same words, seen from the other side. */
export const theirLabel = (label: string) => ({ 'A bit about me': 'About them', 'What I do': 'What they do', 'Things I love': 'Things they love', 'What I’d love one day': 'Would love one day', 'My sizes': 'Sizes', 'Not for me': 'Not for them' })[label] ?? label;

/** A birthday in the calendar. It comes from a profile, so there is nothing to change here. */
export function BirthdaySheet({ id, onPlan, onClose }: { id: string; onPlan: (event: EventDraft) => void; onClose: () => void }) {
  const { me, partner } = useCouple();
  const about = useAbout(id);
  const premium = usePremium().flow;
  const [asking, setAsking] = useState(false);
  const mine = id === me.id;
  const name = mine ? 'Your' : `${partner?.display_name}’s`;
  const [next] = birthdaysBetween([{ id, name, birthday: about?.birthday ?? '' }], today(), addDays(today(), 366));
  if (asking) return <FlowChat path="/calendar" first={ideaStarters(`for ${name} birthday`)} onClose={onClose} />;
  return (
    <Sheet title={`${name} birthday`} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <Avatar id={id} size={52} />
        <T style={{ flex: 1 }}>{next ? `${dayLabel(next.day)}${next.turns ? `, turning ${next.turns}` : ''}` : ''}</T>
      </View>
      {mine ? <Button kind="soft" icon="edit-2" label="Change it in your profile" onPress={() => { onClose(); router.push('/about'); }} /> : (
        <>
          <Button icon="gift" premium={premium} label="Ideas with Flow" onPress={() => setAsking(true)} />
          <PresentFacts id={id} />
          {next ? <Button kind="soft" icon="calendar" label="Plan something that day" onPress={() => onPlan({ ...newEvent(next.day), title: '' })} /> : null}
          <T kind="small">What you talk about with Flow stays with you. An event in the calendar doesn’t: you both see those.</T>
        </>
      )}
    </Sheet>
  );
}

/** On Home, from three weeks before your partner's birthday, until you put it away. */
export function BirthdaySoon() {
  const premium = usePremium().flow;
  const colors = useColors();
  const accent = useAccent();
  const { partner } = useCouple();
  const about = useAbout(partner?.id);
  const seen = useSeen().data;
  const markSeen = useMarkSeen();
  const [asking, setAsking] = useState(false);
  const soon = soonBirthday(partner && about ? { id: partner.id, name: `${partner.display_name}’s`, birthday: about.birthday } : null, today());
  if (!partner || !soon || !seen || seen.some((s) => s.item_id === partner.id)) return null;
  return (
    <Card style={{ padding: space.m }}>
      <View style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
        <Icon name="gift" size={22} color={accent.strong} />
        <View style={{ flex: 1 }}>
          <T kind="label">{`${partner.display_name}’s birthday is ${soon.days === 0 ? 'today' : soon.days === 1 ? 'tomorrow' : `in ${soon.days} days`}`}</T>
          <T kind="small">Only you see this.</T>
        </View>
        <IconButton name="x" label="Put it away" color={colors.muted} onPress={() => void markSeen([partner.id])} />
      </View>
      <Button small kind="soft" premium={premium} label="Ideas with Flow" onPress={() => setAsking(true)} />
      {asking ? <FlowChat path="/home" first={ideaStarters(`for ${partner.display_name}’s birthday`)} onClose={() => setAsking(false)} /> : null}
    </Card>
  );
}
