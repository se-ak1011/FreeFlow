import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Item } from '@/components/board';
import { Cells } from '@/components/cells';
import { Chips } from '@/components/forms';
import { Press } from '@/components/motion';
import { Cell } from '@/components/organic';
import { Bare, Brief, Button, Icon, T, useAccent, type IconName } from '@/components/ui';
import { CalendarBoard } from '@/features/calendar/page';
import { useCalendar } from '@/features/calendar/use-calendar';
import { NotAllowed } from '@/features/clock/allowed';
import type { Alarm } from '@/features/clock/clock';
import { firstTimer } from '@/features/clock/dial';
import { LiveClock } from '@/features/clock/live';
import { Quiet } from '@/features/clock/quiet';
import { SleepSheet, SleepTimes } from '@/features/clock/sleep';
import { AlarmRow, AlarmSheet, QuickTimers, TimerRow } from '@/features/clock/parts';
import { useClock } from '@/features/clock/store';
import { ShoppingCard, TasksCard } from '@/features/dashboard/household-cards';
import { useBridges, useCheckIns, useGoals, useLists, useMoney, useOpenTasks, useSplits, useSubmissions, useSuggestions } from '@/features/dashboard/data';
import { MigraineSwitch } from '@/features/account/migraine';
import { useCouple } from '@/features/account/session';
import { Picker, ReceiptsCard, TaxCard, TodosCard } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';
import { Logo } from '@/features/business/logo';
import { EntrySheet, newExpense, newIncome } from '@/features/business/sheets';
import { useBusinessCalendar } from '@/features/business/use-calendar';
import type { EntryDraft } from '@/features/business/api';
import { useOwnerOf } from '@/features/business/whose';
import { JournalCard, MoodCard } from '@/features/dashboard/me-cards';
import { GoalsCard } from '@/features/dashboard/us-cards';
import { EnergyCard } from '@/features/energy/cards';
import { faceOf } from '@/features/kids/animals';
import { useChildren, useKidBalances, useKidJobs, useKidProgress } from '@/features/kids/api';
import { Waiting } from '@/features/kids/rewards';
import { useStartKids, week } from '@/features/kids/start';
import { MoneyGate } from '@/features/locked/money';
import { savePaid, type MoneyDraft } from '@/features/money/api';
import { MoneyNow, useNextBills } from '@/features/money/current';
import { MoneySheet } from '@/features/money/money-sheet';
import { TargetsCard } from '@/features/money/plan-cards';
import { BillSheet, HouseBillsCard } from '@/features/money/split-card';
import { SnapSheet } from '@/features/snap/sheet';
import { startCheckIn } from '@/features/us/api';
import { bridgeStage } from '@/features/us/bridge';
import { openBridge, StartBridge } from '@/features/us/start-bridge';
import { checkInStatus, stageOf } from '@/features/us/status';
import { SuggestionSheet, SuggestSheet } from '@/features/us/suggestions';
import { ideaStage, ideaStatus, isLive } from '@/features/us/ideas';
import type { Suggestion } from '@/lib/types';
import type { SpaceId } from './summaries';
import { addDays, dayLabel, today } from '@/lib/dates';
import { useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import { pounds } from '@/lib/money';
import { space } from '@/theme';

/** What opens over Home, whichever way it looks: what someone needs most of a space, in sight at once, with nothing to unfold. The rest is on its page. */

function Part({ icon, title, note, page, action, children }: { icon: IconName; title: string; note?: string; /** Everything about it. */ page?: Href; action?: ReactNode; children: ReactNode }) {
  const accent = useAccent();
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <Press accessibilityRole={page ? 'button' : 'none'} accessibilityLabel={page ? `Open ${title.toLowerCase()}` : undefined} disabled={!page} onPress={() => { tick(); router.push(page!); }} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44 }}>
          <Icon name={icon} size={18} color={accent.strong} />
          <T kind="heading" size={18} style={{ flex: 1 }}>{title}</T>
          {note ? <T kind="small" size={13}>{note}</T> : null}
          {page ? <Icon name="chevron-right" size={17} color={accent.strong} /> : null}
        </Press>
        {action}
      </View>
      {children}
    </View>
  );
}

/** What is less often needed is a page, one press away. */
const Ways = ({ ways }: { ways: { icon: IconName; label: string; href: Href; premium?: boolean }[] }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
    {ways.map((w) => <Button key={w.label} small kind="soft" icon={w.icon} label={w.label} premium={w.premium} onPress={() => { tick(); router.push(w.href); }} />)}
  </View>
);

/** The month, with the week and the year next to it. */
export function CalendarPopup() {
  const [day, setDay] = useState(today());
  const [view, setView] = useState<'week' | 'month' | 'year' | 'pictures'>('month');
  const calendar = useCalendar(day.slice(0, 4));
  return (
    <Bare value={false}>
      <View style={{ gap: space.m }}>
        <CalendarBoard open calendar={calendar} views={['week', 'month', 'year']} view={view} onView={setView} day={day} onDay={setDay} />
        <Ways ways={[{ icon: 'calendar', label: 'Tags and pictures', href: '/calendar' }]} />
      </View>
    </Bare>
  );
}

/** The to-dos and the shopping. */
export function HouseholdPopup() {
  const tasks = useOpenTasks().data?.length;
  const toBuy = (useLists().data ?? []).flatMap((l) => l.shopping_items).filter((i) => !i.purchased_at).length;
  return (
    <View style={{ gap: space.l }}>
      <Part icon="check-square" title="To-dos" note={tasks ? `${tasks} to do` : 'All done'} page="/household/tasks"><Bare value><TasksCard page={null} /></Bare></Part>
      <Part icon="shopping-cart" title="Shopping" note={toBuy ? `${toBuy} to buy` : 'Nothing to buy'} page="/household/shopping"><Bare value><ShoppingCard page={null} /></Bare></Part>
      <Ways ways={[{ icon: 'coffee', label: 'Meals', href: '/household/meals' }, { icon: 'lock', label: 'Locked notes', href: '/locked' }, { icon: 'credit-card', label: 'Wallet', href: '/wallet' }]} />
    </View>
  );
}

/** Timers and alarms, from the clock itself. */
export function ClockPopup() {
  const { alarms, timers } = useClock();
  const [setting, setSetting] = useState(false);
  const [editing, setEditing] = useState<Alarm | 'new' | null>(null);
  return (
    <View style={{ gap: space.l }}>
      <Part icon="watch" title="Timer">
        <LiveClock size={190} bare setting={setting} onSetting={setSetting} />
        {/* The clock shows the first one. */}
        {timers.filter((t) => t !== firstTimer(timers)).map((t) => <TimerRow key={t.id} timer={t} />)}
        {setting ? null : <QuickTimers onOther={() => setSetting(true)} />}
      </Part>
      <Part icon="bell" title="Alarms" action={<Button small kind="soft" icon="plus" label="New alarm" onPress={() => setEditing('new')} />}>
        <NotAllowed />
        {alarms.length ? alarms.map((a) => <AlarmRow key={a.id} alarm={a} onEdit={() => setEditing(a)} />) : <T kind="small">For waking up, medication or leaving on time.</T>}
      </Part>
      <Ways ways={[{ icon: 'moon', label: 'Sleep and clock styles', href: '/clock' }]} />
      {editing ? <AlarmSheet alarm={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
    </View>
  );
}

/** Everything for the night, one press away: quiet, when to sleep, and what wakes them. The timers are here too, because the clock on Home counts. */
export function SleepPopup() {
  const { alarms } = useClock();
  const { settings: { style: { sleep } } } = useCouple();
  const [editing, setEditing] = useState<Alarm | 'new' | null>(null);
  const [setting, setSetting] = useState(false);
  const [planning, setPlanning] = useState(false);
  const mine = alarms.filter((a) => !a.wake);
  return (
    <View style={{ gap: space.l }}>
      <Quiet />
      <Part icon="moon" title="Sleep schedule" action={<Button small kind="soft" icon={sleep ? 'edit-2' : 'plus'} label={sleep ? 'Change' : 'Set it up'} name={sleep ? 'Change your sleep schedule' : 'Set up your sleep schedule'} onPress={() => setPlanning(true)} />}>
        {sleep ? <SleepTimes sleep={sleep} /> : <T kind="small">When you sleep, with an alarm to wake you and a sign when it’s time for bed.</T>}
      </Part>
      <Part icon="bell" title="Alarms" action={<Button small kind="soft" icon="plus" label="New alarm" onPress={() => setEditing('new')} />}>
        <NotAllowed />
        {mine.length ? mine.map((a) => <AlarmRow key={a.id} alarm={a} onEdit={() => setEditing(a)} />) : <T kind="small">For medication, or leaving on time.</T>}
      </Part>
      <Part icon="watch" title="Timer">
        {setting ? <LiveClock size={190} bare setting onSetting={setSetting} /> : <QuickTimers alone onOther={() => setSetting(true)} />}
      </Part>
      {planning ? <SleepSheet onClose={() => setPlanning(false)} /> : null}
      {editing ? <AlarmSheet alarm={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
    </View>
  );
}

/** What there is, what comes next and what they save for. */
export function MoneyPopup() {
  const { kind } = useCouple();
  const { act } = useAction();
  const accent = useAccent();
  const items = useMoney().data ?? [];
  const splits = useSplits().data ?? [];
  const next = useNextBills().slice(0, 4);
  const [editing, setEditing] = useState<MoneyDraft | null>(null);
  const [bill, setBill] = useState<string | null>(null);
  const opened = splits.find((b) => b.id === bill);
  return (
    <View style={{ gap: space.l }}>
      <MoneyNow />
      {kind === 'housemates' ? <Part icon="home" title="House bills"><Bare value><Brief value><HouseBillsCard /></Brief></Bare></Part> : null}
      <Part icon="calendar" title="Coming up" page="/money">
        {next.map(({ item, day }) => (
          <Item key={item.id + day} title={item.title} detail={`${day < today() ? 'Was due ' : ''}${dayLabel(day)}${item.by_hand ? ', to pay yourself' : ''}`} onPress={() => (item.split ? setBill(item.split) : setEditing(item))}
            {...(item.by_hand && { check: `Paid ${item.title}`, onCheck: () => act(() => savePaid(item.id, { paid_until: day, paid_on: today() })).then((ok) => { if (ok) success(); return ok; }) })}
            end={<T kind="label" size={15} color={accent.strong}>{pounds(item.amount)}</T>} />
        ))}
        {next.length ? null : <T kind="small">{items.length ? 'No bills in the next month.' : 'Type a bill or your wages below, like “rent £600 a month”.'}</T>}
      </Part>
      <Part icon="target" title="Saving for" page="/money"><Bare value><Brief value><TargetsCard on="present" /></Brief></Bare></Part>
      <Ways ways={[{ icon: 'list', label: 'Every bill and income', href: '/money' }, { icon: 'trending-up', label: 'Future', href: '/money?time=future', premium: true }, { icon: 'home', label: 'Generational', href: '/money?time=generations', premium: true }]} />
      {opened ? <BillSheet initial={opened} onClose={() => setBill(null)} /> : editing ? <MoneySheet initial={editing} onClose={() => setEditing(null)} /> : null}
    </View>
  );
}

/** Three things to begin, and what is going on between the two of them. */
export function UsPopup() {
  const { me, partner, partnerName, relationship, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [doing, setDoing] = useState<'suggest' | 'bridge' | Suggestion | null>(null);
  const checkIns = useCheckIns().data ?? [];
  const answers = useSubmissions().data ?? [];
  const goals = (useGoals().data ?? []).filter((g) => g.status === 'active').length;
  const ideas = (useSuggestions().data ?? []).filter((s) => isLive(ideaStage(s, me.id))).sort((a, b) => (a.day ?? '9999').localeCompare(b.day ?? '9999')).slice(0, 4);
  const bridges = (useBridges().data ?? []).filter((b) => !b.finished_at).slice(0, 3);
  const status = checkInStatus(checkIns, answers, me.id, partnerName, relationship!.check_in_every_days);
  const running = checkIns[0] && stageOf(checkIns[0].id, answers, me.id) !== 'together' ? checkIns[0] : null;
  const openCheckIn = (id: string) => router.push({ pathname: '/us/check-ins/[id]', params: { id } }, { withAnchor: true });
  const words = { write: 'Write your side', waiting: 'Not ready yet', stuck: 'Not finished', done: 'Read it together' };
  return (
    <View style={{ gap: space.l, paddingTop: space.s }}>
      <Cells of={[
        partner ? { icon: 'send', label: 'Suggest', name: 'Suggest something', onPress: () => setDoing('suggest') } : { icon: 'send', label: 'Ideas', name: 'Ideas for two', onPress: () => router.push('/us/suggestions') },
        partner ? { icon: 'git-merge', label: 'Bridge', name: 'Start a bridge', onPress: () => setDoing('bridge') } : { icon: 'git-merge', label: 'A hard talk', onPress: () => router.push('/us/bridges') },
        { icon: 'heart', label: 'Check-in', name: running ? 'Open the check-in' : 'Start a check-in', busy, onPress: () => (!partner ? router.push('/us/check-ins') : running ? openCheckIn(running.id) : void act(async () => openCheckIn(await startCheckIn(relationshipId)))) },
      ]} />
      {partner ? (
        <Part icon="heart" title="Between you">
          {ideas.map((s) => <Item key={s.id} title={s.title} detail={ideaStatus(s, me.id, partnerName)} onPress={() => setDoing(s)} />)}
          {bridges.map((b) => <Item key={b.id} title={`Bridge: ${b.topic}`} detail={words[bridgeStage(b, me.id)]} onPress={() => openBridge(b.id)} />)}
          <Item title={status.title} detail={status.detail} onPress={running ? () => openCheckIn(running.id) : undefined} />
        </Part>
      ) : null}
      {goals ? <Part icon="flag" title="Goals" page="/us/goals"><Bare value><Brief value><GoalsCard /></Brief></Bare></Part> : null}
      <Ways ways={[...(goals ? [] : [{ icon: 'flag' as const, label: 'Goals', href: '/us/goals' as const }]), { icon: 'users', label: 'Profiles', href: '/us/profiles' }, { icon: 'life-buoy', label: 'Get help', href: '/us/help' }]} />
      {doing === 'suggest' ? <SuggestSheet onClose={() => setDoing(null)} /> : doing === 'bridge' ? <StartBridge onClose={() => setDoing(null)} /> : doing ? <SuggestionSheet suggestion={doing} onClose={() => setDoing(null)} /> : null}
    </View>
  );
}

/** What the kids are waiting for, and each of them with their points and their own space. */
export function KidsPopup() {
  const accent = useAccent();
  const children = useChildren().data ?? [];
  const progress = useKidProgress().data ?? [];
  const balances = useKidBalances().data ?? [];
  const jobs = (useKidJobs().data ?? []).slice(0, 4);
  const { start, sheet } = useStartKids();
  return (
    <View style={{ gap: space.l, paddingTop: space.s }}>
      <Bare value><Waiting items={children} /></Bare>
      {children.map((c) => {
        const points = balances.find((b) => b.child_id === c.id)?.points ?? 0;
        return (
          <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <Cell width={78} fill={accent.soft} line={accent.rim}><T size={34} aria-hidden style={{ lineHeight: 44 }}>{faceOf(c.animal)}</T></Cell>
            <View style={{ flex: 1, gap: 2 }}>
              <T kind="heading" size={20}>{c.name}</T>
              <T kind="small">{`${points} ${points === 1 ? 'point' : 'points'}. ${week(c, progress)}`}</T>
              <View style={{ flexDirection: 'row', marginTop: space.xs }}><Button small icon="play" label="Hand the phone over" name={`Start the kids’ space for ${c.name}`} onPress={() => start(c.id)} /></View>
            </View>
          </View>
        );
      })}
      <Part icon="star" title="Helping at home" page="/kids-setup">
        {jobs.map((j) => <Item key={j.id} title={j.title} detail={`${j.points} ${j.points === 1 ? 'point' : 'points'}, ${j.daily ? 'every day' : 'one time'}`} />)}
        {jobs.length ? null : <T kind="small">Add a job below, and they earn points with it.</T>}
      </Part>
      <Ways ways={[{ icon: 'eye', label: 'What they see', href: '/kids' }, { icon: 'sliders', label: 'Videos, photos and tablet', href: '/kids-setup' }]} />
      {sheet}
    </View>
  );
}

/** How someone is, and a few words about the day. */
export function MePopup() {
  const { settings, couple } = useCouple();
  return (
    <Brief value><Bare value>
      <View style={{ gap: space.xl, paddingTop: space.s }}>
        {settings.energy ? <EnergyCard /> : null}
        <MoodCard />
        <Bare value><JournalCard /></Bare>
        <MigraineSwitch />
        <Ways ways={[{ icon: 'book-open', label: 'My journal', href: '/me/journal' }, { icon: 'smile', label: 'Earlier feelings', href: '/me/reflections' }, { icon: 'compass', label: 'Patterns', href: '/me/insights', premium: true }, ...(couple ? [] : [{ icon: 'flag' as const, label: 'Goals', href: '/us/goals' as const }])]} />
      </View>
    </Bare></Brief>
  );
}

/** Which business it is about, if there are more. */
function Which() {
  const { list, business, choose } = useBusinessChoice();
  if (!business) return <Bare value><Picker list={list} choose={choose} /></Bare>;
  return list.length > 1 ? <Chips options={list.map((b) => ({ value: b.id, label: b.name, picture: b.logo_path ? <Logo business={b} size={24} /> : null }))} value={business.id} onChange={choose} /> : null;
}

/** What to do, what comes up and who still has to pay. */
export function BusinessPopup() {
  const { business } = useBusinessChoice();
  const calendar = useBusinessCalendar();
  const owner = useOwnerOf()(business?.id);
  const [snapping, setSnapping] = useState(false);
  const [entry, setEntry] = useState<EntryDraft | null>(null);
  if (!business) return <Which />;
  const todo = business.business_tasks.filter((t) => !t.completed_at).length;
  const unpaid = business.business_entries.filter((e) => e.direction === 'in' && !e.paid);
  const soon = calendar.between(today(), addDays(today(), 13)).filter((e) => e.source.kind === 'event').slice(0, 3);
  return (
    <View style={{ gap: space.l, paddingTop: space.s }}>
      <Which />
      {owner ? null : <Cells of={[
        { icon: 'camera', label: 'Snap it', name: `Snap something for ${business.name}`, premium: true, onPress: () => setSnapping(true) },
        { icon: 'arrow-down-left', label: 'Money in', name: 'New income', onPress: () => setEntry(newIncome(business)) },
        { icon: 'arrow-up-right', label: 'Money out', name: 'New expense', onPress: () => setEntry(newExpense(business)) },
      ]} />}
      <Part icon="check-square" title="To-dos" note={todo ? `${todo} to do` : 'All done'}><Bare value><Brief value><TodosCard key={business.id} business={business} /></Brief></Bare></Part>
      {unpaid.length ? (
        <Part icon="clock" title="Still to be paid">
          {unpaid.slice(0, 4).map((e) => <Item key={e.id} title={e.title} detail={dayLabel(e.happened_on)} end={<T kind="label" size={15}>{pounds(e.amount)}</T>} onPress={() => setEntry(e)} />)}
        </Part>
      ) : null}
      <Part icon="calendar" title="Coming up" page="/business/calendar">
        {soon.map((e) => <Item key={e.key} title={e.title} detail={dayLabel(e.from)} onPress={() => calendar.open(e)} />)}
        {soon.length ? null : <T kind="small">Nothing in the next two weeks.</T>}
      </Part>
      <Ways ways={[{ icon: 'map', label: 'Plan, photos and notes', href: '/business' }, { icon: 'percent', label: 'Tax pot', href: '/tax' }]} />
      {calendar.sheets}
      {snapping ? <SnapSheet here={business.id} onClose={() => setSnapping(false)} /> : null}
      {entry ? <EntrySheet initial={entry} onClose={() => setEntry(null)} /> : null}
    </View>
  );
}

/** What to put aside, and the receipts. */
export function TaxPopup() {
  const { business } = useBusinessChoice();
  if (!business) return <Which />;
  return (
    <Brief value>
      <View style={{ gap: space.l, paddingTop: space.s }}>
        <Which />
        <Bare value><TaxCard key={`tax ${business.id}`} business={business} /></Bare>
        <Part icon="camera" title="Receipts" page="/tax"><ReceiptsCard key={business.id} business={business} /></Part>
        <Ways ways={[{ icon: 'percent', label: 'How it adds up', href: '/tax' }]} />
      </View>
    </Brief>
  );
}

/** Behind the PIN. */
const gated = (Inside: () => ReactNode) => function Gated() { return <MoneyGate><Inside /></MoneyGate>; };
export const popups: Record<SpaceId, () => ReactNode> = {
  household: HouseholdPopup, calendar: CalendarPopup, kids: KidsPopup, us: UsPopup, money: gated(MoneyPopup), me: MePopup, business: gated(BusinessPopup), tax: gated(TaxPopup),
};
