import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { Field, Group, Segments, Sheet, SwitchRow } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Button, Card, FitTitle, Icon, IconButton, List, Row, Screen, T, useAccent, useLook } from '@/components/ui';
import { deleteAccount, leaveRelationship, openWith, setCheckInRhythm, setPassword, signOut } from '@/features/account/api';
import { EnterCode, Invite, Kinds, KindSheet, kindTitle } from '@/features/account/connect';
import { useTour } from '@/features/tour/tour';
import { useCouple, useSession, useSettings } from '@/features/account/session';
import { removeTag } from '@/features/energy/api';
import { canPin, pin } from '@/features/notes/shortcut';
import { useReminders } from '@/features/reminders/store';
import { useAction } from '@/lib/data';
import { confirm, notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { tick } from '@/lib/haptics';
import { isOwner } from '@/lib/owner';
import { space } from '@/theme';

const rhythms = [{ value: 7, label: 'Weekly' }, { value: 14, label: 'Every 2 weeks' }, { value: 30, label: 'Monthly' }];

export default function Account() {
  const startTour = useTour();
  const colors = useColors();
  const styles = useStyles();
  const { session } = useSession();
  const { me, partner, partnerName, relationship, own, kind, couple } = useCouple();
  const [choosing, setChoosing] = useState(false);
  const [password, setNew] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState(false);
  const { act, busy } = useAction();
  const accent = useAccent();
  const { accents, corner } = useLook();
  const { settings, change } = useSettings();
  const reminders = useReminders().settings;

  const switchEnergy = async (energy: boolean) => {
    // A tag nobody can reach any more shouldn't stay on.
    if (!energy && !await act(() => removeTag(me.id))) return;
    // Pages that were arranged before get its card too.
    const layouts = Object.fromEntries(Object.entries(settings.layouts).map(([area, cards]) =>
      [area, energy && (area === 'home' || area === 'me') && !cards.some((c) => c.id === 'energy') ? [cards[0], { id: 'energy' }, ...cards.slice(1)].filter(Boolean) : cards]));
    await change({ energy, layouts });
  };

  const leave = () => confirm(
    partner ? `Disconnect from ${partner.display_name}?` : 'Leave this space?',
    !partner ? 'Everything you see in Household, Calendar and Money will be deleted, and so will shared businesses, because nobody else is connected. Your Me space is not affected.'
      : couple ? `You lose access to Household, Us, Money and shared businesses. ${partner.display_name} keeps the shared content, including your bridges and what you shared in check-ins. Surprises you hid in to-dos are deleted. Your Me space is not affected.`
      : `You lose access to the shared household, the house bills and any business you share. ${partner.display_name} keeps those. What is only yours stays with you.`,
    partner ? 'Disconnect' : 'Leave', () => act(() => leaveRelationship(!partner, me.id, relationship!.id)));

  // Without the old one, which may be forgotten. So the phone checks that it is you.
  const savePassword = async () => {
    if (!await isOwner('Choose a new password') || !await act(() => setPassword(password!))) return;
    setNew(null);
    notify('Your new password is saved. This phone stays signed in.');
  };

  return (
    <Screen>
      <View style={[styles.profile, accent.solid, { borderRadius: corner }]}>
        <View style={{ flexDirection: 'row' }}>
          <Avatar id={me.id} size={60} ring={colors.surface} />
          {partner ? <View style={{ marginLeft: -16 }}><Avatar id={partner.id} size={60} ring={colors.surface} /></View> : null}
        </View>
        <View style={{ flex: 1 }}>
          <FitTitle key={me.display_name} title={me.display_name} size={22} color="#FFFFFF" />
          <T kind="small" color="#FFFFFF">{partner ? `Connected with ${partner.display_name}` : kind === 'solo' ? 'Just you' : 'Not connected yet'}</T>
          <T kind="small" size={12.5} color="#FFFFFF" numberOfLines={1}>{session?.user.email}</T>
        </View>
        <IconButton name="edit-2" label="Edit your profile" color="#FFFFFF" onPress={() => router.push('/about')} />
      </View>

      <List>
        <Row icon="droplet" title="Make it yours" detail="Colours, fonts, tabs and shapes" href="/look"
          right={<View style={{ flexDirection: 'row' }}>{[accents.home, accents.calendar, accents.us].map((a, i) => <View key={a.area} style={[styles.dot, { backgroundColor: a.strong, marginLeft: i ? -8 : 0 }]} />)}</View>} />
        {relationship ? <Row icon="map" title="Show me around" detail="A short walk through the app" onPress={startTour} /> : null}
        {Platform.OS === 'web' ? null : <Row icon="plus-square" title="Quick note on your home screen" detail={Platform.OS === 'ios' ? 'Hold the Free-Flow icon' : 'An icon of its own'} onPress={() => { tick(); if (canPin()) void pin().catch((error) => notify(errorMessage(error))); else notify('Hold the Free-Flow icon on your home screen, and choose Quick note.'); }} />}
        {relationship ? <Row icon="bell" title="Reminders" detail={reminders.on ? 'On for this phone' : 'Off'} href="/reminders" /> : null}
        {relationship ? <Row icon="smile" title="Kids" detail="Their own space, behind a PIN" href="/kids-setup" /> : null}
      </List>

      <Group title="What you use" note="Switching something off keeps everything in it. Only your own app changes.">
        <List>
          <SwitchRow icon="credit-card" title="Money" detail="Now, the future and the family after you" on={settings.money} onChange={(money) => void change({ money })} />
          <SwitchRow icon="briefcase" premium title="Business and Tax pot" detail="Ideas, to-dos, income and receipts" on={settings.business} onChange={(business) => void change({ business })} />
          <SwitchRow icon="battery-charging" title="Energy card" detail="For low days: shows what is enough" on={settings.energy} onChange={(on) => void switchEnergy(on)} />
          {relationship ? <SwitchRow icon="message-circle" title="Flow button" detail="Talk to Flow from every page" on={!settings.style.flow?.off} onChange={(on) => void change({ style: { ...settings.style, flow: { ...settings.style.flow, off: !on } } })} /> : null}
        </List>
      </Group>

      {partner && relationship ? null : (
        <Group title="Who you share with">
          {relationship?.closed ? (
            <Card>
              <T>{`${couple ? 'Your partner has' : 'The other person has'} disconnected. Only they can rejoin this space. ${own ? 'Leave it to go on with only your own things, or to start with someone else.' : 'You can go on by yourself with everything that is here. To start fresh with someone else, leave it first.'}`}</T>
              {own ? null : <Button kind="soft" icon="user" label="Carry on by myself" busy={busy} onPress={() => void act(() => openWith('solo'))} />}
            </Card>
          ) : relationship ? <List><Row icon="users" title={kindTitle(kind)} detail={kind === 'solo' ? 'Share with a partner, a friend or a housemate' : 'Use it by yourself, or share with someone else'} onPress={() => { tick(); setChoosing(true); }} /></List> : <Kinds />}
          <Invite />
          {relationship && kind === 'solo' ? null : <EnterCode />}
        </Group>
      )}
      {relationship && couple && partner ? (
        <Group title="Check in with each other" note={`${partner.display_name} sees the same rhythm.`}>
          <Segments name="How often do you want to check in?" options={rhythms} value={relationship.check_in_every_days} onChange={(days) => void act(() => setCheckInRhythm(relationship.id, days))} />
        </Group>
      ) : null}
      {choosing ? <KindSheet onClose={() => setChoosing(false)} /> : null}

      {relationship ? (
        <List>
          <Row icon="folder" title="Family papers" detail="To arrange one day, in your own time" href="/papers" />
          {couple ? null : <Row icon="life-buoy" title="Get help" detail="People to call when things are hard" href="/us/help" />}
        </List>
      ) : null}

      <Group title="Privacy and account">
        <List>
          <Row icon="lock" title="What stays private" onPress={() => { tick(); setPrivacy(!privacy); }} right={<Icon name={privacy ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />} />
          {privacy ? (
            <View style={{ paddingBottom: space.m, gap: space.s }}>
              {couple ? <T kind="small">{partner?.display_name ?? 'Your partner'} can never open your journal, reflections, insights, private notes, or energy, or what you wrote for a bridge. A low energy or flare tag shows only when you put one on, and a surprise in a to-do only once it’s earned. What you start is visible until you press Stop, and that you don’t enjoy something stays yours.</T>
                : <T kind="small">{kind === 'solo' ? 'Nobody else can open anything of yours here.' : `${partnerName === 'your friend' ? 'Your friend' : partnerName} sees the to-dos and events you share, the shopping, the fridge, meals and house bills. Your own to-dos and events, money, savings, goals, kids, routine, energy, journal and private notes stay with you. So does a business, unless you choose to share it.`}</T>}
              <T kind="small">Flow is the helper you can talk to from every page, and the one behind the bridge, insights, receipts, thinking savings targets through and planning a business. When you ask it something, the text or photo it needs, and in a talk what you let it look at and what it remembers for you, is sent to a service outside the app, Anthropic, to be answered. For a business it can also search the internet, and is told to leave names and amounts out of that. That happens only when you press the button, and each screen says what is sent.</T>
            </View>
          ) : null}
          <Row icon="key" title="Choose a new password" detail="Also if you forgot the old one" onPress={() => setNew('')} />
          <Row icon="log-out" title="Sign out" right={null} onPress={() => void act(signOut)} />
          {relationship && kind !== 'solo' ? <Row danger icon="user-x" title={partner ? `Disconnect from ${partner.display_name}` : 'Leave this space'} onPress={leave} /> : null}
          <Row danger icon="trash-2" title="Delete my account" onPress={() => confirm(
            'Delete your account?',
            'Your profile, everything that is only yours, your own businesses and your photos will be permanently deleted. This can’t be undone.',
            'Delete account', () => act(() => deleteAccount(!partner, me.id, Object.values(settings.backgrounds), own?.id)))} />
        </List>
      </Group>

      {password !== null ? (
        <Sheet title="A new password" onClose={() => setNew(null)}>
          <T>You don’t need the old one. Your phone may ask for your fingerprint, face or code first.</T>
          <Field label="New password" hint="At least 8 characters." value={password} onChangeText={setNew} secureTextEntry autoComplete="new-password" />
          <Button label="Save password" busy={busy} disabled={password.length < 8} onPress={() => void savePassword()} />
        </Sheet>
      ) : null}
    </Screen>
  );
}

const useStyles = themed((colors) => ({
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.l, paddingRight: space.s },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.surface },
}));
