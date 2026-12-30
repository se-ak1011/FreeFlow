import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field, Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { radius, space } from '@/theme';
import { suggest } from './api';
import { WhenFields, type When } from './suggestions';
import { askText, calms, needs, talkTitle, type Calm, type Need } from './talk';

/** Tonight at eight, or tomorrow if that is nearly here. */
const soon = (): When => ({ day: new Date().getHours() >= 19 ? addDays(today(), 1) : today(), starts: '20:00' });

/** Asks for a time to talk about something hard, so that it doesn't come out of nowhere, for either of them. */
export function AskTalkSheet({ onClose }: { onClose: () => void }) {
  const accent = useAccent();
  const { accents, colors } = useLook();
  const { partnerName, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [need, setNeed] = useState<Need | null>(null);
  const [calm, setCalm] = useState<Calm[]>([]);
  const [about, setAbout] = useState('');
  const [when, setWhen] = useState<When>(soon);
  const note = askText(need, calm, about);
  const send = async () => {
    if (await act(() => suggest(relationshipId, { title: talkTitle, note, asks: true, talk: true, ...when }))) { success(); onClose(); }
  };
  return (
    <Sheet sign={<Icon name="message-circle" size={28} color={accent.mark} />} title={talkTitle} onClose={onClose}>
      <Chips label="What do you need from it?" options={needs} value={need} onChange={setNeed} />
      <View style={{ gap: space.s }}>
        <T kind="label">{`Good for ${partnerName} to know (optional)`}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {calms.map(({ value, label }) => {
            const on = calm.includes(value);
            return (
              <Press key={value} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); setCalm(on ? calm.filter((c) => c !== value) : [...calm, value]); }}
                style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? accents.home.fill : colors.line, backgroundColor: on ? accents.home.fill : colors.surface }}>
                <T size={15} color={on ? accents.home.on : colors.ink}>{label}</T>
              </Press>
            );
          })}
        </View>
      </View>
      <Field label="What is it about? (optional)" hint="A few neutral words, or keep it for then." value={about} onChangeText={setAbout} maxLength={200} />
      <WhenFields needed value={when} onChange={setWhen} />
      {note ? <View accessible style={{ padding: space.m, borderRadius: radius.s, backgroundColor: accent.soft }}><T size={15} color={accent.strong}>{`${partnerName} reads: ${note}`}</T></View> : null}
      <Button icon="send" label={`Ask ${partnerName}`} busy={busy} disabled={!when.day} onPress={() => void send()} />
      <T kind="small">{`${partnerName} says yes or chooses another time. Then it’s in the calendar for both of you.`}</T>
    </Sheet>
  );
}
