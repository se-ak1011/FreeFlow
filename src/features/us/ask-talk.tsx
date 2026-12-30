import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field, Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import type { Draft } from '@/lib/types';
import { radius, space } from '@/theme';
import { suggest } from './api';
import { useHasFlow } from './prepare';
import { WhenFields, type When } from './suggestions';
import { askText, calms, needs, talkTitle, type Calm, type Need } from './talk';

/** The other one chooses, unless a day is given. Then eight in the evening is a likely time. */
const theirs: When = { day: null, starts: '20:00' };

/** Asks for a time to talk about something hard, so that it doesn't come out of nowhere, for either of them. */
export function AskTalkSheet({ onClose, start, onPrepare }: { onClose: () => void; /** What Flow came up with. */ start?: Draft; /** Talks it through first. Elsewhere that opens on the page. */ onPrepare?: () => void }) {
  const accent = useAccent();
  const { accents, colors } = useLook();
  const { partnerName, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [need, setNeed] = useState<Need | null>(start?.need ?? null);
  const [calm, setCalm] = useState<Calm[]>([]);
  const [about, setAbout] = useState(start?.about ?? '');
  const flow = useHasFlow();
  const [when, setWhen] = useState<When>(theirs);
  const note = askText(need, calm, about);
  const send = async () => {
    if (await act(() => suggest(relationshipId, { title: talkTitle, note, asks: true, talk: true, day: when.day, starts: when.day && when.starts }))) { success(); onClose(); }
  };
  return (
    <Sheet sign={<Icon name="message-circle" size={28} color={accent.mark} />} title={talkTitle} onClose={onClose}>
      {flow && !start ? <Button kind="soft" icon="edit-3" label="Talk it through with Flow first" onPress={() => { onClose(); if (onPrepare) onPrepare(); else router.push('/us/talk?flow=1', { withAnchor: true }); }} /> : null}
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
      <Field label="What is it about? (optional)" hint={`So that ${partnerName} can get ready for it.`} value={about} onChangeText={setAbout} maxLength={500} multiline style={{ minHeight: 60 }} />
      <WhenFields any={`${partnerName} chooses`} value={when} onChange={setWhen} />
      {note ? <View accessible style={{ padding: space.m, borderRadius: radius.s, backgroundColor: accent.soft }}><T size={15} color={accent.strong}>{`${partnerName} reads: ${note}`}</T></View> : null}
      <Button icon="send" label={`Ask ${partnerName}`} busy={busy} onPress={() => void send()} />
      <T kind="small">{when.day ? `${partnerName} says yes or chooses another time. Then it’s in the calendar for both of you.` : `${partnerName} chooses a time when they’re ready for it, and you say yes to it. Then it’s in the calendar for both of you.`}</T>
    </Sheet>
  );
}
