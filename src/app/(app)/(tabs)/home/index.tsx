import { useState } from 'react';
import { View } from 'react-native';
import { AccountButton } from '@/components/account-button';
import { Wholes } from '@/components/board';
import { useLayout } from '@/components/layout';
import { Screen, T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { AllTodosCard } from '@/features/business/cards';
import {
  useBridges, useBusinesses, useCheckIns, useEvents, useGoals, useHouseholdNotes, useJournal, useLists, useMoney, useOpenTasks, useQuickNotes, useReflections, useSubmissions,
} from '@/features/dashboard/data';
import { ShoppingCard, TasksCard } from '@/features/dashboard/household-cards';
import { JournalCard, MoodCard } from '@/features/dashboard/me-cards';
import { PileCard } from '@/features/dashboard/pile-card';
import { BridgeCard, CheckInCard, GoalsCard } from '@/features/dashboard/us-cards';
import { ClockCard } from '@/features/clock/card';
import { WeekCard } from '@/features/calendar/week-card';
import { BusyCard } from '@/features/busy/card';
import { BirthdaySoon } from '@/features/profile/birthday';
import { DayCard } from '@/features/day/card';
import { useDays, useToday } from '@/features/energy/api';
import { useDocked } from '@/features/home/dock';
import { KitchenKeeper } from '@/features/fridge/keeper';
import { SeriousBanner } from '@/features/home/serious-banner';
import { EnergyCard, PartnerTag } from '@/features/energy/cards';
import { isLow } from '@/features/energy/plan';
import { MoneyGlance } from '@/features/money/glance';
import { NewsCard } from '@/features/news/news-card';
import { LockedCard } from '@/features/locked/card';
import { SilentLine } from '@/features/clock/quiet';
import { useSilent } from '@/features/reminders/store';
import { WalletBoard } from '@/features/wallet/card';
import { NotesCard } from '@/features/notes/notes-card';
import { SuggestionsCard } from '@/features/us/suggestions';
import { SleepButton, SpacesComb, useStart } from '@/features/spaces/start';
import { TodayButton } from '@/features/spaces/today';
import { WithPanels } from '@/features/spaces/panel';
import { wholes } from '@/features/spaces/whole';
import { useSpot } from '@/features/tour/spots';
import { UpdateCard } from '@/features/update/card';
import { fromDay, today } from '@/lib/dates';
import { space } from '@/theme';

function greeting() {
  const hour = new Date().getHours();
  return hour < 5 ? 'Hello' : hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';
}

/** The day with every space, or your own mix of cards from all of them. */
export default function HomeDashboard() {
  const { start } = useLook();
  return <Wholes value={wholes}><KitchenKeeper />{start === 'cards' ? <OwnMix /> : <Start />}</Wholes>;
}

function Start() {
  const silent = useSilent();
  const { me } = useCouple();
  const spaces = useSpot('spaces');
  const [banners, setBanners] = useState(0);
  const [serious, setSerious] = useState(0);
  const between = useLook().gap;
  // The + floats in that corner, and must not lie on the banner.
  const corner = useDocked() ? 0 : 46;
  const gap = between + 4;
  // What can't wait is loud enough to stand under the day, so that what comes next is the first thing to see.
  const page = useStart((banners ? banners + gap : 0) + (serious ? serious + between + corner : 0), (
    <View style={{ marginTop: serious ? 0 : -between, marginBottom: serious ? corner : 0 }}><View onLayout={(e) => setSerious(e.nativeEvent.layout.height)} style={{ gap: between }}>{silent ? null : <SeriousBanner />}</View></View>
  ));
  const date = fromDay(today()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <WithPanels>
    <Screen root fill="snug" note={(color) => <T kind="small" size={14} color={color} numberOfLines={1}>{date}</T>} title={`${greeting()}, ${me.display_name}`} action={<Corner />} loads={[useOpenTasks(), useEvents(), useLists(), useSubmissions(), useMoney(), useReflections()]}>
      {/* The picture takes what these leave. Without any of them there is no gap either. */}
      <View onLayout={(e) => setBanners(e.nativeEvent.layout.height)} style={{ gap, marginBottom: banners ? 0 : -gap }}>
        <SilentLine />
        {silent ? null : <UpdateCard />}
        <BusyCard />
        <PartnerTag />
      </View>
      <View ref={spaces} collapsable={false} style={{ flexGrow: 1 }}>{page}</View>
      {silent ? null : <><BirthdaySoon /><NewsCard /></>}
    </Screen>
    </WithPanels>
  );
}

/** The night, the account and the list of today, at the top of Home. */
const Corner = () => (
  <View style={{ alignItems: 'flex-end', gap: 6 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}><SleepButton /><View ref={useSpot('account')} collapsable={false}><AccountButton alone /></View></View>
    <TodayButton />
  </View>
);

function OwnMix() {
  const silent = useSilent();
  const { me, settings, couple } = useCouple();
  const businesses = useBusinesses();
  const days = useDays();
  const day = useToday();
  const quiet = settings.energy && isLow(day) && day?.quiet;
  const loads = [
    useOpenTasks(), useEvents(), useLists(), useHouseholdNotes(), useGoals(), useCheckIns(), useSubmissions(), useBridges(),
    useMoney(), useQuickNotes(), useJournal(), useReflections(), ...(settings.business ? [businesses] : []), ...(settings.energy ? [days] : []),
  ];
  const page = useLayout('home', {
    piles: { title: 'My chart', icon: 'pie-chart', node: (chart) => <PileCard chart={chart} />, full: true },
    energy: settings.energy && { title: 'My energy', icon: 'battery-charging', node: <EnergyCard home />, full: true },
    tasks: { title: 'To-do list', icon: 'check-square', node: <TasksCard own /> },
    events: { title: 'Calendar', icon: 'calendar', node: <WeekCard />, full: true },
    clock: { title: 'Clock', icon: 'clock', node: <ClockCard />, full: true },
    notes: { title: 'Quick notes', icon: 'edit-3', node: <NotesCard /> },
    shopping: { title: 'Shopping', icon: 'shopping-cart', node: <ShoppingCard /> },
    money: { title: 'Money', icon: 'credit-card', node: <MoneyGlance /> },
    business: settings.business && { title: 'Business', icon: 'briefcase', node: <AllTodosCard /> },
    mood: { title: 'How do you feel', icon: 'smile', node: <MoodCard />, full: true },
    journal: { title: 'Journal', icon: 'book-open', node: <JournalCard />, full: true },
    codes: { title: 'Locked notes', icon: 'lock', node: <LockedCard /> },
    wallet: { title: 'Wallet', icon: 'credit-card', node: <WalletBoard /> },
    checkin: couple && { title: 'Check-in', icon: 'heart', node: <CheckInCard /> },
    suggestions: couple && { title: 'Suggestions', icon: 'send', node: <SuggestionsCard />, full: true },
    bridge: couple && { title: 'Bridge', icon: 'git-merge', node: <BridgeCard />, full: true },
    goals: { title: 'Goals', icon: 'flag', node: <GoalsCard /> },
  }, quiet ? 'energy' : undefined);
  return (
    <WithPanels>
    <Screen root title={`${greeting()}, ${me.display_name}`} action={<Corner />} loads={loads}>
      <SilentLine />
      {silent ? null : <UpdateCard />}
      <BusyCard />
      <View ref={useSpot('today')} collapsable={false}><DayCard /></View>
      {silent ? null : <SeriousBanner />}
      <View ref={useSpot('spaces')} collapsable={false}><SpacesComb /></View>
      {silent ? null : <BirthdaySoon />}
      <PartnerTag />
      {silent ? null : <NewsCard />}
      {page}
    </Screen>
    </WithPanels>
  );
}
