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
import { aboutFields, birthdaysBetween, ideaStarters, soonBirthday, theirLabel } from './about';
import { useAbout, useThem } from './api';

/** What helps to find a present, from their own words. */
const helpful = ['wishes', 'loves', 'hobbies', 'food', 'sizes', 'avoid'];
export function PresentFacts() {
  const colors = useColors();
  const about = useThem()?.about;
  const facts = helpful.flatMap((key) => { const f = aboutFields.find((x) => x.key === key)!; return about?.[f.key] ? [{ ...f, text: about[f.key] }] : []; });
  return facts.length ? facts.map((f) => <View key={f.key}><T kind="label">{theirLabel(f.label)}</T><T kind="small" color={colors.ink}>{f.text}</T></View>)
    : <T kind="small">There’s nothing here to go by yet. You can write down what they love on the Profiles page.</T>;
}
/** A birthday in the calendar. It comes from a profile, so there is nothing to change here. */
export function BirthdaySheet({ id, onPlan, onClose }: { id: string; onPlan: (event: EventDraft) => void; onClose: () => void }) {
  const { me, partner } = useCouple();
  const own = useAbout(me.id);
  const them = useThem();
  const premium = usePremium().flow;
  const [asking, setAsking] = useState(false);
  const mine = id === me.id;
  const about = mine ? own : them?.about;
  const name = mine ? 'Your' : `${them?.name}’s`;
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
          <PresentFacts />
          {next ? <Button kind="soft" icon="calendar" label="Plan something that day" onPress={() => onPlan({ ...newEvent(next.day), title: '' })} /> : null}
          <T kind="small">{partner ? 'What you talk about with Flow stays with you. An event in the calendar doesn’t: you both see those.' : 'It comes from your own notes, on the Profiles page.'}</T>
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
  const { couple } = useCouple();
  const them = useThem();
  const seen = useSeen().data;
  const markSeen = useMarkSeen();
  const [asking, setAsking] = useState(false);
  const soon = soonBirthday(couple && them ? { id: them.id, name: `${them.name}’s`, birthday: them.about.birthday } : null, today());
  if (!them || !soon || !seen || seen.some((s) => s.item_id === them.id)) return null;
  return (
    <Card style={{ padding: space.m }}>
      <View style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
        <Icon name="gift" size={22} color={accent.strong} />
        <View style={{ flex: 1 }}>
          <T kind="label">{`${them.name}’s birthday is ${soon.days === 0 ? 'today' : soon.days === 1 ? 'tomorrow' : `in ${soon.days} days`}`}</T>
          <T kind="small">Only you see this.</T>
        </View>
        <IconButton name="x" label="Put it away" color={colors.muted} onPress={() => void markSeen([them.id])} />
      </View>
      <Button small kind="soft" premium={premium} label="Ideas with Flow" onPress={() => setAsking(true)} />
      {asking ? <FlowChat path="/home" first={ideaStarters(`for ${them.name}’s birthday`)} onClose={() => setAsking(false)} /> : null}
    </Card>
  );
}
