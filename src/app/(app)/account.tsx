import { useState } from 'react';
import { Chips, Field } from '@/components/forms';
import { Button, Card, Screen, Section, T } from '@/components/ui';
import { deleteAccount, leaveRelationship, rename, setCheckInRhythm, signOut } from '@/features/account/api';
import { EnterCode, Invite } from '@/features/account/connect';
import { useCouple, useSession } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import { colors } from '@/theme';

const rhythms = [{ value: 7, label: 'Weekly' }, { value: 14, label: 'Every 2 weeks' }, { value: 30, label: 'Monthly' }];

export default function Account() {
  const { session } = useSession();
  const { me, partner, relationship } = useCouple();
  const [name, setName] = useState(me.display_name);
  const { act, busy } = useAction();

  const leave = () => confirm(
    partner ? `Disconnect from ${partner.display_name}?` : 'Leave this space?',
    partner
      ? `You lose access to Our Home and Us. ${partner.display_name} keeps the shared content, including what you shared in check-ins and conversations. Your Me space is not affected.`
      : 'Everything in Our Home and Us will be deleted, because nobody else is connected. Your Me space is not affected.',
    partner ? 'Disconnect' : 'Leave', () => act(leaveRelationship));

  return (
    <Screen title="Account">
      <Section title="You">
        <Card>
          <Field label="Name" value={name} onChangeText={setName} maxLength={60} />
          <T kind="small">{session?.user.email}</T>
          <Button label="Save name" kind="soft" busy={busy} disabled={!name.trim() || name.trim() === me.display_name}
            onPress={() => act(() => rename(me.id, name.trim()))} />
        </Card>
      </Section>

      <Section title="Your partner">
        {partner ? (
          <Card>
            <T>You are connected with {partner.display_name}.</T>
          </Card>
        ) : (
          <>
            {relationship?.closed ? (
              <Card>
                <T>Your partner has disconnected. Only they can rejoin this space. To start fresh with someone else, leave it first.</T>
              </Card>
            ) : null}
            <Invite />
            <EnterCode />
          </>
        )}
        {relationship ? (
          <Card>
            <Chips label="How often do you want to check in?" options={rhythms} value={relationship.check_in_every_days}
              onChange={(days) => act(() => setCheckInRhythm(relationship.id, days))} />
          </Card>
        ) : null}
        {relationship ? <Button label={partner ? 'Disconnect from partner' : 'Leave this space'} kind="danger" onPress={leave} /> : null}
      </Section>

      <Section title="Privacy">
        <T color={colors.muted}>
          Your partner can never open your journal, reflections or insights. When you use an AI feature, the text it needs is
          sent to Anthropic to be answered. That happens only when you press the button, and each screen says what is sent.
        </T>
      </Section>

      <Button label="Sign out" kind="soft" icon="log-out" onPress={() => act(signOut)} />
      <Button label="Delete my account" kind="danger" onPress={() => confirm(
        'Delete your account?',
        'Your profile and everything in your Me space will be permanently deleted. This can’t be undone.',
        'Delete account', () => act(deleteAccount))} />
    </Screen>
  );
}
