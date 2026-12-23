import { useState } from 'react';
import { Chips, Field } from '@/components/forms';
import { Button, Card, List, Row, Screen, Section, T } from '@/components/ui';
import { deleteAccount, leaveRelationship, rename, setCheckInRhythm, signOut } from '@/features/account/api';
import { EnterCode, Invite } from '@/features/account/connect';
import { useCouple, useSession, useSettings } from '@/features/account/session';
import { removeTag } from '@/features/energy/api';
import { useAction } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import { colors } from '@/theme';

const rhythms = [{ value: 7, label: 'Weekly' }, { value: 14, label: 'Every 2 weeks' }, { value: 30, label: 'Monthly' }];

export default function Account() {
  const { session } = useSession();
  const { me, partner, relationship } = useCouple();
  const [name, setName] = useState(me.display_name);
  const { act, busy } = useAction();
  const { settings, change } = useSettings();

  const switchEnergy = async (energy: boolean) => {
    // A tag nobody can reach any more shouldn't stay on.
    if (!energy && !await act(() => removeTag(me.id))) return;
    // Pages that were arranged before get its card too.
    const layouts = Object.fromEntries(Object.entries(settings.layouts).map(([area, cards]) =>
      [area, energy && (area === 'home' || area === 'business') && !cards.some((c) => c.id === 'energy') ? [cards[0], { id: 'energy' }, ...cards.slice(1)].filter(Boolean) : cards]));
    await change({ energy, layouts });
  };

  const leave = () => confirm(
    partner ? `Disconnect from ${partner.display_name}?` : 'Leave this space?',
    partner
      ? `You lose access to Household, Us, Money and shared businesses. ${partner.display_name} keeps the shared content, including what you shared in check-ins and conversations. Your Me space is not affected.`
      : 'Everything in Household, Us and Money will be deleted, and so will shared businesses, because nobody else is connected. Your Me space is not affected.',
    partner ? 'Disconnect' : 'Leave', () => act(() => leaveRelationship(!partner)));

  return (
    <Screen title="Settings">
      <Section title="You">
        <Card>
          <Field label="Name" value={name} onChangeText={setName} maxLength={60} />
          <T kind="small">{session?.user.email}</T>
          <Button label="Save name" kind="soft" busy={busy} disabled={!name.trim() || name.trim() === me.display_name}
            onPress={() => act(() => rename(me.id, name.trim()))} />
        </Card>
      </Section>

      <Section title="Your app">
        <List>
          <Row icon="droplet" title="Make it yours" detail="Colours, fonts, tabs and layout" href="/look" />
        </List>
        <Card>
          <Chips label="Money tab" options={[{ value: true, label: 'Shown' }, { value: false, label: 'Hidden' }]} value={settings.money} onChange={(money) => void change({ money })} />
          <Chips label="Business and Tax pot tabs" options={[{ value: true, label: 'On' }, { value: false, label: 'Off' }]} value={settings.business} onChange={(business) => void change({ business })} />
          <T kind="small">For your business ideas, with to-dos, income, a tax pot and a vault for receipts. Hiding a tab keeps everything in it.</T>
          <Chips label="Energy tab" options={[{ value: true, label: 'On' }, { value: false, label: 'Off' }]} value={settings.energy} onChange={(on) => void switchEnergy(on)} />
          <T kind="small">For chronic illness, neurodivergence or any time energy is short: plan days that fit, business included. It only changes your own app. {partner?.display_name ?? 'Your partner'} sees nothing of it, unless you put on a low energy or flare tag.</T>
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
          Your partner can never open your journal, reflections, insights, private notes, private businesses, energy plans or symptoms. When you use an AI feature, the text it needs is
          sent to Anthropic to be answered. That happens only when you press the button, and each screen says what is sent.
        </T>
      </Section>

      <Button label="Sign out" kind="soft" icon="log-out" onPress={() => act(signOut)} />
      <Button label="Delete my account" kind="danger" onPress={() => confirm(
        'Delete your account?',
        'Your profile, everything in your Me space, your private businesses and your photos will be permanently deleted. This can’t be undone.',
        'Delete account', () => act(() => deleteAccount(!partner, Object.values(settings.backgrounds))))} />
    </Screen>
  );
}
