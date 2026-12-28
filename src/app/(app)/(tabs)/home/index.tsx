import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { AccountButton } from '@/components/account-button';
import { Wholes } from '@/components/board';
import { useLayout } from '@/components/layout';
import { Screen, useLook } from '@/components/ui';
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
import { topOf } from '@/features/day/tops';
import { DayCard } from '@/features/day/card';
import { useDays, useToday } from '@/features/energy/api';
import { SeriousBanner } from '@/features/home/serious-banner';
import { EnergyCard, PartnerTag } from '@/features/energy/cards';
import { isLow } from '@/features/energy/plan';
import { MoneyGlance } from '@/features/money/glance';
import { NewsCard } from '@/features/news/news-card';
import { LockedCard } from '@/features/locked/card';
import { WalletBoard } from '@/features/wallet/card';
import { NotesCard } from '@/features/notes/notes-card';
import { SuggestionsCard } from '@/features/us/suggestions';
import { useStart } from '@/features/spaces/start';
import { Over, Panel, type Opened } from '@/features/spaces/panel';
import { NextUp } from '@/features/spaces/orbit-view';
import { useDocked, useOnePicture } from '@/features/home/dock';
import { wholes } from '@/features/spaces/whole';
import { useSpot } from '@/features/tour/spots';
import { UpdateCard } from '@/features/update/card';

function greeting() {
  const hour = new Date().getHours();
  return hour < 5 ? 'Hello' : hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';
}

/** Every space on a line or a note, or your own mix of cards from all of them. */
export default function HomeDashboard() {
  const { start } = useLook();
  return <Wholes value={wholes}>{start === 'cards' ? <OwnMix /> : <Start way={start} />}</Wholes>;
}

function Start({ way }: { way: 'picture' | 'lines' | 'notes' }) {
  const { me } = useCouple();
  const spaces = useSpot('spaces');
  const [banners, setBanners] = useState(0);
  const gap = useLook().gap + 4;
  const { arrange, page } = useStart(way, banners ? banners + gap : 0);
  const one = useOnePicture();
  const docked = useDocked();
  const ring = topOf(useCouple().settings.style.top) === 'ring';
  const [over, setOver] = useState<{ all: Opened[]; id: string | null }>({ all: [], id: null });
  const show = useCallback((next: Opened) => setOver(({ all }) => ({ all: [...all.filter((o) => o.id !== next.id), next], id: next.id })), []);
  const shut = useCallback(() => setOver(({ all }) => ({ all, id: null })), []);
  return (
    <Over value={show}><View style={{ flex: 1 }}>
    <Screen root fill={one ? 'snug' : true} note={one ? (color) => <NextUp color={color} /> : undefined} title={`${greeting()}, ${me.display_name}`} action={<>{arrange}<View ref={useSpot('account')} collapsable={false}><AccountButton alone /></View></>} loads={[useOpenTasks(), useEvents(), useLists(), useSubmissions(), useMoney(), useReflections()]}>
      {/* The picture takes what these leave. Without any of them there is no gap either. */}
      <View onLayout={(e) => setBanners(e.nativeEvent.layout.height)} style={{ gap, marginBottom: banners ? 0 : -gap }}>
        <SeriousBanner />
        <UpdateCard />
        <BusyCard onRing={one && ring} />
        <PartnerTag />
      </View>
      {one ? null : <><Today /><BirthdaySoon /><NewsCard /></>}
      <View ref={spaces} collapsable={false} style={{ flexGrow: 1 }}>{page}</View>
      {one ? <><BirthdaySoon /><NewsCard />{docked ? null : <View style={{ height: 50 }} />}</> : null}
    </Screen>
    {over.all.map((o) => <Panel key={o.id} of={o} shown={o.id === over.id} onClose={shut} />)}
    </View></Over>
  );
}

const Today = () => <View ref={useSpot('today')} collapsable={false}><DayCard /></View>;

function OwnMix() {
  const { me, settings, couple } = useCouple();
  const businesses = useBusinesses();
  const days = useDays();
  const day = useToday();
  const quiet = settings.energy && isLow(day) && day?.quiet;
  const loads = [
    useOpenTasks(), useEvents(), useLists(), useHouseholdNotes(), useGoals(), useCheckIns(), useSubmissions(), useBridges(),
    useMoney(), useQuickNotes(), useJournal(), useReflections(), ...(settings.business ? [businesses] : []), ...(settings.energy ? [days] : []),
  ];
  const { arrange, page } = useLayout('home', {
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
    <Screen root title={`${greeting()}, ${me.display_name}`} action={<>{arrange}<View ref={useSpot('account')} collapsable={false}><AccountButton alone /></View></>} loads={loads}>
      <SeriousBanner />
      <UpdateCard />
      <BusyCard />
      <View ref={useSpot('today')} collapsable={false}><DayCard /></View>
      <BirthdaySoon />
      <PartnerTag />
      <NewsCard />
      <View ref={useSpot('spaces')} collapsable={false} style={{ flexGrow: 1 }}>{page}</View>
    </Screen>
  );
}
