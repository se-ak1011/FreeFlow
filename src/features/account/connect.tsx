import { useState } from 'react';
import { Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Field } from '@/components/forms';
import { Button, Card, Screen, T } from '@/components/ui';
import { AccountButton } from '@/components/account-button';
import { useAction } from '@/lib/data';
import { dayLabel, toDay } from '@/lib/dates';
import { colors, fonts, space } from '@/theme';
import { acceptInvitation, createInvitation } from './api';
import { useCouple } from './session';

/** Shown in place of the shared areas until this person has started or joined a relationship. */
export function Connect() {
  const { me } = useCouple();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }}>
      <Screen title={`Hello, ${me.display_name}`} action={<AccountButton />}>
        <T>Our Home and Us are shared with your partner. One of you creates an invitation, and the other enters the code. Your Me space is ready now and always stays private.</T>
        <Invite />
        <EnterCode />
      </Screen>
    </View>
  );
}

export function Invite() {
  const { invitation, partner } = useCouple();
  const { act, busy } = useAction();
  if (partner) return null;
  if (!invitation) {
    return (
      <Card>
        <T kind="heading">Invite your partner</T>
        <T color={colors.muted}>You get a code to send them. You can start setting things up while you wait.</T>
        <Button label="Create an invitation" icon="send" busy={busy} onPress={() => act(createInvitation)} />
      </Card>
    );
  }
  const code = `${invitation.code.slice(0, 4)} ${invitation.code.slice(4)}`;
  return (
    <Card tint>
      <T kind="heading">Your partner’s code</T>
      <T selectable accessibilityLabel={`Invitation code ${invitation.code.split('').join(' ')}`}
        style={{ fontFamily: fonts.strong, fontSize: 32, lineHeight: 40, letterSpacing: 3 }}>{code}</T>
      <T kind="small">Works once, until {dayLabel(toDay(new Date(invitation.expires_at)))}. Your partner creates an account and enters it there.</T>
      <Button label="Send the code" icon="share" onPress={() => void Share.share({
        message: `Join me on FreeFlow. Create your account in the app, then enter this code: ${code}`,
      }).catch(() => {})} />
      <Button label="Make a new code" kind="plain" busy={busy} onPress={() => act(createInvitation)} />
    </Card>
  );
}

export function EnterCode() {
  const { relationship, partner } = useCouple();
  const [code, setCode] = useState('');
  const { act, busy } = useAction();
  if (partner) return null;
  return (
    <Card>
      <T kind="heading">Have a code?</T>
      {relationship && !relationship.closed ? (
        <T color={colors.muted}>What you have already added to Our Home and Us moves into your shared space, where your partner can see it.</T>
      ) : null}
      <View style={{ gap: space.m }}>
        <Field label="Your partner’s code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={12} />
        <Button label="Connect" kind="soft" busy={busy} disabled={code.replace(/[^a-z0-9]/gi, '').length < 8}
          onPress={() => act(() => acceptInvitation(code))} />
      </View>
    </Card>
  );
}
