import { useState } from 'react';
import { Share, View } from 'react-native';
import { Chips, Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Card, Icon, List, Row, Screen, T, useAccent, type IconName } from '@/components/ui';
import { cardsFor } from '@/components/templates';
import { AccountButton } from '@/components/account-button';
import { useAction } from '@/lib/data';
import { dayLabel, toDay } from '@/lib/dates';
import { success } from '@/lib/haptics';
import type { SpaceKind } from '@/lib/types';
import { space } from '@/theme';
import { createInvitation, joinSpace, openWith } from './api';
import { useCouple, useSettings } from './session';

const kinds: { value: SpaceKind; icon: IconName; title: string; detail: string }[] = [
  { value: 'solo', icon: 'user', title: 'Just me', detail: 'Everything is ready right away, and only you see it.' },
  { value: 'couple', icon: 'heart', title: 'My partner', detail: 'Share your home, plans and money. You can start on your own.' },
  { value: 'housemates', icon: 'users', title: 'A friend or housemate', detail: 'Share the household and split the bills. The rest stays yours.' },
];
export const kindTitle = (kind: SpaceKind) => kinds.find((k) => k.value === kind)!.title;

/** Shown in place of the shared areas until this person has said how they use the app. */
export function Connect() {
  const { me } = useCouple();
  const accent = useAccent();
  return (
    <View style={{ flex: 1, backgroundColor: accent.page }}>
      <Screen root title={`Hello, ${me.display_name}`} action={<AccountButton />}>
        <T>Who is this app for? You can change it later in Settings.</T>
        <Kinds />
        <EnterCode />
      </Screen>
    </View>
  );
}

function useCardsFor() {
  const { settings, change } = useSettings();
  return async (kind: SpaceKind) => { const layouts = cardsFor(kind, settings.layouts); if (layouts !== settings.layouts) await change({ layouts }); };
}

/** Just me, a partner or a friend. `now`: how it is already. */
export function Kinds({ now, onDone }: { now?: SpaceKind; onDone?: () => void }) {
  const { act, busy } = useAction();
  const arrange = useCardsFor();
  const choose = async (kind: SpaceKind) => {
    if (kind === now || !await act(() => openWith(kind))) return;
    await arrange(kind);
    success();
    onDone?.();
  };
  return (
    <List>
      {kinds.map((k) => <Row key={k.value} icon={k.icon} title={k.title} detail={k.detail} onPress={busy ? undefined : () => void choose(k.value)} right={k.value === now ? <Icon name="check" size={18} /> : undefined} />)}
    </List>
  );
}

/** In Settings, as long as nobody else is in it. */
export function KindSheet({ onClose }: { onClose: () => void }) {
  const { kind } = useCouple();
  return (
    <Sheet title="Who do you share with?" onClose={onClose}>
      <Kinds now={kind} onDone={onClose} />
      <T kind="small">Everything you have stays. With a partner, they see your household, plans, money, kids and businesses once they join. With a friend, all of that stays only yours, and you start a household together next to it.</T>
    </Sheet>
  );
}

export function Invite() {
  const colors = useColors();
  const { invitation, partner, kind } = useCouple();
  const { act, busy } = useAction();
  if (partner || kind === 'solo') return null;
  const friend = kind === 'housemates';
  if (!invitation) {
    return (
      <Card>
        <T kind="heading">{friend ? 'Invite your friend' : 'Invite your partner'}</T>
        <T color={colors.muted}>You get a code to send them. Everything works for you alone too, so there is no hurry.</T>
        <Button label="Create an invitation" icon="send" busy={busy} onPress={() => act(createInvitation)} />
      </Card>
    );
  }
  const code = `${invitation.code.slice(0, 4)} ${invitation.code.slice(4)}`;
  return (
    <Card tint>
      <T kind="heading">{friend ? 'Your friend’s code' : 'Your partner’s code'}</T>
      <T selectable accessibilityLabel={`Invitation code ${invitation.code.split('').join(' ')}`}
        strong size={30} style={{ letterSpacing: 3 }}>{code}</T>
      <T kind="small">{`Works once, until ${dayLabel(toDay(new Date(invitation.expires_at)))}. They create an account and enter it there, as ${friend ? '“A friend or housemate”' : '“My partner”'}.`}</T>
      <Button label="Send the code" icon="share" onPress={() => void Share.share({
        message: `Join me on Free-Flow. Create your account in the app, then enter this code${friend ? ' as my friend or housemate' : ''}: ${code}`,
      }).catch(() => {})} />
      <Button label="Make a new code" kind="plain" busy={busy} onPress={() => act(createInvitation)} />
    </Card>
  );
}

export function EnterCode() {
  const colors = useColors();
  const { relationship, partner, kind: now } = useCouple();
  const [kind, setKind] = useState<SpaceKind>(now === 'housemates' ? 'housemates' : 'couple');
  const [code, setCode] = useState('');
  const arrange = useCardsFor();
  const { act, busy } = useAction();
  if (partner) return null;
  return (
    <Card>
      <T kind="heading">Have a code?</T>
      <View style={{ gap: space.m }}>
        <Chips label="Whose code is it?" options={kinds.slice(1).map((k) => ({ value: k.value, label: k.title }))} value={kind} onChange={setKind} />
        {relationship && !relationship.closed ? (
          <T color={colors.muted}>{kind === 'couple' ? 'What you already have moves into the space you share, where your partner can see it. Your journal and private notes don’t.' : 'What you already have stays only yours. You start sharing a household next to it.'}</T>
        ) : null}
        <Field label="The code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={12} />
        <Button label="Connect" kind="soft" busy={busy} disabled={code.replace(/[^a-z0-9]/gi, '').length < 8}
          onPress={async () => { if (await act(() => joinSpace(code, kind))) await arrange(kind); }} />
      </View>
    </Card>
  );
}
