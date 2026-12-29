import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { Field, Group, Sheet } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { rounded } from '@/components/organic';
import { Button, Card, FitTitle, Icon, IconButton, List, Row, Screen, T, useAccent, useLook } from '@/components/ui';
import { deleteAccount, leaveRelationship, openWith, setPassword, signOut } from '@/features/account/api';
import { EnterCode, Invite, Kinds, KindSheet, kindTitle } from '@/features/account/connect';
import { useTour } from '@/features/tour/tour';
import { useCouple, useSession, useSettings } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { confirm, notify } from '@/lib/dialogs';
import { tick } from '@/lib/haptics';
import { isOwner } from '@/lib/owner';
import { space } from '@/theme';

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
  const { settings } = useSettings();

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
      <View style={[styles.profile, accent.solid, rounded(corner)]}>
        <View style={{ flexDirection: 'row' }}>
          <Avatar id={me.id} size={60} ring={colors.surface} />
          {partner ? <View style={{ marginLeft: -16 }}><Avatar id={partner.id} size={60} ring={colors.surface} /></View> : null}
        </View>
        <View style={{ flex: 1 }}>
          <FitTitle key={me.display_name} title={me.display_name} size={22} color={accent.on} />
          <T kind="small" color={accent.on}>{partner ? `Connected with ${partner.display_name}` : kind === 'solo' ? 'Just you' : 'Not connected yet'}</T>
          <T kind="small" size={12.5} color={accent.on} numberOfLines={1}>{session?.user.email}</T>
        </View>
        <IconButton name="edit-2" label="Edit your profile" color={accent.on} onPress={() => router.push('/about')} />
      </View>

      <List>
        <Row icon="droplet" title="Make it yours" detail="Home layout, colours and fonts" href="/look"
          right={<View style={{ flexDirection: 'row' }}>{[accents.home, accents.calendar, accents.us].map((a, i) => <View key={a.area} style={[styles.dot, { backgroundColor: a.strong, marginLeft: i ? -8 : 0 }]} />)}</View>} />
        <Row icon="toggle-left" title="How it works" detail="What you use, mornings and reminders" href="/habits" />
        {relationship ? <Row icon="map" title="Show me around" detail="A short walk through the app" onPress={startTour} /> : null}
        {relationship ? <Row icon="smile" title="Kids" detail="Their own space, behind a PIN" href="/kids-setup" /> : null}
      </List>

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
