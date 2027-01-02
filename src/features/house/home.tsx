import { Image } from 'expo-image';
import { router } from 'expo-router';
import { use, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { AccountButton, Avatar } from '@/components/account-button';
import { Item } from '@/components/board';
import { Press } from '@/components/motion';
import { Cell } from '@/components/organic';
import { Bare, Brief, Button, Icon, T, useLook, type IconName } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { openAdd } from '@/features/add/open';
import type { Aim } from '@/features/add/sort';
import { useBusy } from '@/features/busy/provider';
import { countdown, timeLeft, timerName } from '@/features/clock/clock';
import { SilentLine } from '@/features/clock/quiet';
import { useClock, useNow } from '@/features/clock/store';
import { useLists, useOpenTasks, usePots } from '@/features/dashboard/data';
import { TasksCard, ToBuy } from '@/features/dashboard/household-cards';
import { JournalCard, MoodCard } from '@/features/dashboard/me-cards';
import { toTime } from '@/features/day/plan';
import { useDay } from '@/features/day/use-day';
import { PartnerTag } from '@/features/energy/cards';
import { FlowChat } from '@/features/flow/chat';
import { Octopus } from '@/features/flow/octopus';
import { useMatches } from '@/features/games/rivals/api';
import { openDocked } from '@/features/home/dock';
import { useFinishTask } from '@/features/home/finish';
import { SeriousBanner } from '@/features/home/serious-banner';
import { useChildren, useKidBalances, useKidProgress, useKidsWaiting } from '@/features/kids/api';
import { beginAt } from '@/features/kids/begin';
import { useStartKids, week } from '@/features/kids/start';
import { MoneyGate, useMoneyOpen } from '@/features/locked/money';
import { useMeals } from '@/features/meals/api';
import { mealsOn } from '@/features/meals/plan';
import { MealSheet, newMeal } from '@/features/meals/sheets';
import { useNextBills } from '@/features/money/current';
import { TargetsCard } from '@/features/money/plan-cards';
import { useSilent } from '@/features/reminders/store';
import { Over } from '@/features/spaces/panel';
import { Ways } from '@/features/spaces/part';
import { useOpenSpace } from '@/features/spaces/start';
import { useOpenToday } from '@/features/spaces/today';
import { MorePanel } from '@/features/together/more';
import { UpdateCard } from '@/features/update/card';
import { addDays, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import type { Area } from '@/theme';
import { space } from '@/theme';
import { KitchenOpen } from './kitchen-open';
import type { Words } from './letters';
import { roomPictures } from './pictures';
import { isErrand, roomFor, rooms, type RoomId } from './rooms';
import { spotOf, surfaces, tall, Writing } from './writing';

const ink = '#2f2a3d';
const red = '#a3262b';
const gold = '#d9b981';
const light = '#f6efe4';
const nav = 92;

/** Something in a room: where it is, what it says and what it opens. */
interface Thing { on: string; label: string; open: () => void; words?: Words[] | null; /** Written on something else than what is pressed. */ also?: { on: string; words: Words[] }[]; dot?: boolean }

const icons: Record<RoomId, IconName> = { kitchen: 'coffee', living: 'heart', office: 'briefcase', street: 'map-pin', kid: 'star', me: 'moon' };

/** Home as a house you are in: every cell at the bottom is a room, and what stands in the room opens what it is about. */
export function HouseHome() {
  const insets = useSafeAreaInsets();
  const { accents } = useLook();
  const { me, partner: other, couple, settings } = useCouple();
  const partner = couple ? other : null;
  const over = use(Over);
  const openSpace = useOpenSpace();
  const openToday = useOpenToday();
  const silent = useSilent();
  const { mine, theirs } = useBusy();
  const day = useDay(today());
  const tasks = useOpenTasks().data ?? [];
  const lists = useLists().data ?? [];
  const meals = useMeals().data ?? [];
  const children = useChildren().data ?? [];
  const balances = useKidBalances().data ?? [];
  const waiting = useKidsWaiting().count;
  const turn = useMatches().waiting.length > 0;
  const moneyOpen = useMoneyOpen();
  const pots = usePots().data ?? [];
  const bills = useNextBills();
  const { alarms, timers } = useClock();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  /** The room that was pressed, while it slides there. */
  const heading = useRef<number | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [at, setAt] = useState(0);
  const [inside, setInside] = useState<'fridge' | 'cupboard' | null>(null);
  const [talking, setTalking] = useState(false);
  const [dinner, setDinner] = useState<Parameters<typeof MealSheet>[0]['start'] | null>(null);

  const panel = (id: string, title: string, icon: IconName, area: Area, node: ReactNode, aim?: Aim) => () => { tick(); over({ id: `house-${id}`, title, icon, accent: accents[area], node, aim }); };
  const go = (href: Parameters<typeof router.push>[0]) => () => { tick(); router.push(href); };
  const to = (id: string) => () => { tick(); openSpace(id); };

  const toBuy = lists.flatMap((l) => l.shopping_items).filter((i) => !i.purchased_at).map((i) => (i.quantity ? `${i.name}, ${i.quantity}` : i.name));
  const own = tasks.filter((t) => !t.assigned_to || t.assigned_to === me.id);
  const [out, todos] = [own.filter((t) => isErrand(t.title)), own.filter((t) => !isErrand(t.title))];
  const main = mealsOn(meals, today()).find((m) => m.meal === 'dinner');
  const dinnerAt = day.slots.find((s) => s.kind === 'routine' && /dinner|supper|tea time/i.test(s.title));
  const child = children[0];
  const kids = children.length === 1 ? child.name : 'The kids';
  const points = children.length === 1 ? balances.find((b) => b.child_id === child.id)?.points ?? 0 : null;
  const ring = alarms.filter((a) => a.on && a.next !== null).sort((a, b) => a.next! - b.next!)[0];
  const date = new Date();
  const minute = day.minute ?? 0;
  const todayEvents = day.slots.filter((s) => s.kind === 'event' && s.to > minute);

  const shopping = panel('shopping', 'Shopping', 'shopping-cart', 'household', <Bare value><ToBuy page={null} /></Bare>, { kind: 'buy', only: ['buy', 'todo'] });
  const calendar = to('calendar');
  const journal = panel('journal', 'Journal', 'book-open', 'me', <Brief value><Bare value><View style={{ gap: space.l }}><JournalCard /><Ways ways={[{ icon: 'book-open', label: 'Everything I wrote', href: '/me/journal' }]} /></View></Bare></Brief>);
  const business = settings.business ? to('business') : panel('business', 'Business', 'briefcase', 'home', <View style={{ gap: space.m }}><T>You don’t have Business on. Turn it on in Settings to keep to-dos, money in and out and the tax pot here.</T><Button kind="soft" icon="settings" label="Open Settings" onPress={go('/account')} /></View>);
  const savings = panel('savings', 'Saving for', 'target', 'money', <MoneyGate><Bare value><Brief value><TargetsCard on="present" /></Brief></Bare></MoneyGate>);
  const corner = (id: string, title: string, icon: IconName, says: string, page: Parameters<typeof beginAt>[0]) => panel(id, title, icon, 'kids', <KidCorner says={says} page={page} />);

  const list = (lines: string[], from: number, step: number, of: Omit<Words, 'text' | 'y'>): Words[] => lines.map((text, i) => ({ ...of, text, y: from + i * step }));
  /** As many as fit, and how many more there are. */
  const some = (all: string[], n: number) => (all.length > n ? [...all.slice(0, n - 1), `and ${all.length - n + 1} more`] : all);

  const page = { x: 0.03, size: 0.105, max: 0.94, color: ink };
  const bought = some(toBuy, 13);
  const jars = moneyOpen ? pots.filter((p) => p.target && p.horizon === 'present').slice(0, 3).map((p) => p.title) : [];
  const things: Record<RoomId, Thing[]> = {
    kitchen: [
      { on: 'fridge', label: 'Open the fridge', open: () => { tick(); setInside('fridge'); } },
      { on: 'cupboard', label: 'Open the cupboard', open: () => { tick(); setInside('cupboard'); } },
      { on: 'todos', label: `To-dos: ${todos.length || 'nothing'} to do`, open: panel('todos', 'To-dos', 'check-square', 'household', <Bare value><TasksCard page={null} /></Bare>, { kind: 'todo', only: ['todo', 'buy'] }),
        words: [{ text: 'To-dos', x: 0.5, y: 0.25, size: 0.19, align: 'middle', color: red }, ...(todos.length ? list(some(todos.map((t) => t.title), 4), 0.45, 0.155, { x: 0.04, size: 0.15, max: 0.92, color: ink }) : list(['All done'], 0.55, 0, { x: 0.5, size: 0.16, align: 'middle', color: ink }))] },
      { on: 'dinner', label: `Dinner${main ? `: ${main.title}` : ''}${dinnerAt ? `, ${toTime(dinnerAt.from)}` : ''}`, open: () => { tick(); setDinner(main ?? newMeal()); },
        words: [{ text: 'Dinner', x: 0.5, y: main || dinnerAt ? 0.42 : 0.62, size: 0.36, align: 'middle', color: '#ffc98a' }, ...(main || dinnerAt ? [{ text: main?.title ?? toTime(dinnerAt!.from), x: 0.5, y: 0.8, size: 0.29, max: 0.96, align: 'middle' as const, color: '#ffdcae' }] : [])] },
      { on: 'shopping', label: `Shopping: ${toBuy.length || 'nothing'} to buy`, open: shopping, also: [
        { on: 'pagea', words: [{ text: 'Shopping', x: 0.03, y: 0.115, size: 0.13, color: red }, ...list(bought.length ? bought.slice(0, 6) : ['Nothing to buy'], 0.283, 0.13, page)] },
        { on: 'pageb', words: list(bought.slice(6), 0.153, 0.13, page) }] },
    ],
    living: [
      { on: 'clockface', label: 'Clock: timers and alarms', open: to('clock') },
      { on: 'today', label: 'Calendar', open: calendar, words: [
        { text: date.toLocaleDateString('en-GB', { weekday: 'long' }), x: 0.5, y: 0.24, size: 0.18, max: 0.94, align: 'middle', color: red }, { text: String(date.getDate()), x: 0.5, y: 0.66, size: 0.46, align: 'middle', color: ink },
        { text: todayEvents[0] ? `${toTime(todayEvents[0].from)} ${todayEvents[0].title}` : date.toLocaleDateString('en-GB', { month: 'long' }), x: 0.5, y: 0.89, size: 0.15, max: 0.96, align: 'middle', color: ink }] },
      { on: 'games', label: turn ? 'Games: it’s your turn' : 'Games', open: to('games'), dot: turn },
      { on: 'us', label: 'Between you', open: partner ? to('us') : go('/us/goals') },
      { on: 'journal', label: 'Journal', open: journal },
    ],
    office: [
      { on: 'papers', label: 'Papers', open: go('/papers') },
      { on: 'business', label: 'Business', open: business },
      ...[0, 1, 2].map((i): Thing => ({ on: `jar${i}`, label: jars[i] ? `Saving for ${jars[i]}` : 'Savings', open: savings, words: [{ text: jars[i] ?? 'Savings', x: 0.5, y: 0.66, size: 0.5, max: 0.94, align: 'middle', color: ink }] })),
      { on: 'bills', label: 'Bills', open: to('money'), words: moneyOpen && bills.length
        ? [{ text: 'Bills', x: 0.5, y: 0.31, size: 0.24, align: 'middle', color: red }, ...list(some(bills.map((b) => b.item.title), 3), 0.53, 0.2, { x: 0.07, size: 0.19, max: 0.88, color: ink })]
        : [{ text: 'Bills', x: 0.5, y: 0.6, size: 0.3, align: 'middle', color: ink }] },
      { on: 'money', label: 'Money', open: to('money') },
    ],
    street: [
      { on: 'park', label: 'Calendar', open: calendar, words: [{ text: todayEvents[0]?.title ?? 'Calendar', x: 0.5, y: todayEvents[0] ? 0.46 : 0.63, size: 0.36, max: 0.94, align: 'middle', color: '#fff2dc' }, ...(todayEvents[0] ? [{ text: toTime(todayEvents[0].from), x: 0.5, y: 0.86, size: 0.32, align: 'middle' as const, color: '#ffd693' }] : [])] },
      { on: 'shop', label: `Shop: ${toBuy.length || 'nothing'} to buy`, open: shopping },
      { on: 'post', label: partner ? `Post: a note for ${partner.display_name}` : 'Post: quick notes', open: partner ? () => { tick(); openDocked('sticky'); } : to('notes') },
      { on: 'errands', label: `Errands: ${out.length || 'nothing'} to do`, open: panel('errands', 'Errands', 'map-pin', 'household', <Errands />, { kind: 'todo', only: ['todo', 'buy'] }),
        words: [{ text: 'Errands', x: 0.5, y: 0.19, size: 0.15, align: 'middle', color: '#ffd693' }, ...list(out.length ? some(out.map((t) => t.title), 5) : ['All done'], 0.36, 0.135, { x: out.length ? 0.06 : 0.5, size: 0.118, max: 0.9, align: out.length ? 'left' : 'middle', color: '#f4eee2' })] },
    ],
    kid: [
      { on: 'stars', label: points === null ? 'Points' : `${points} points`, open: to('kids'), words: [{ text: points === null ? 'Points' : `${points} ${points === 1 ? 'point' : 'points'}`, x: 0.5, y: 0.78, size: 0.86, max: 0.98, align: 'middle', color: '#ffd98a' }], dot: waiting > 0 },
      { on: 'bed', label: `${kids}: today`, open: () => openToday(), words: [{ text: kids, x: 0.5, y: 0.7, size: 0.66, max: 0.92, align: 'middle', color: '#ffe2b0' }] },
      { on: 'read', label: 'Read', open: corner('read', 'Read', 'book-open', 'Words with pictures, in English and in Spanish, read out loud.', 'spanish') },
      { on: 'learn', label: 'Learn', open: corner('learn', 'Learn', 'edit-2', 'Tracing letters, the moon tonight and motorbikes.', 'learn') },
      { on: 'videos', label: 'iPad: videos and photos', open: go('/kids-setup') },
      { on: 'play', label: 'Play', open: corner('play', 'Play', 'play', 'Find it, shadows, and the games with coins.', 'games') },
    ],
    me: [
      { on: 'mine', label: 'Make it mine', open: go('/look') },
      { on: 'alarm', label: ring ? `Alarm at ${ring.time}. Sleep and alarms` : 'Sleep and alarms', open: to('sleep'), words: [{ text: ring?.time ?? 'Sleep', x: 0.5, y: 0.7, size: 0.6, max: 0.96, align: 'middle', color: '#ffc98a' }] },
      { on: 'wallet', label: 'Wallet', open: go('/wallet') },
      { on: 'journal', label: 'Journal', open: journal },
      { on: 'mood', label: 'How are you?', open: panel('mood', 'How are you?', 'smile', 'me', <Brief value><Bare value><MoodCard /><Ways ways={[{ icon: 'smile', label: 'Earlier feelings', href: '/me/reflections' }]} /></Bare></Brief>) },
    ],
  };
  const names: Record<RoomId, string> = { kitchen: 'Household', living: 'Us', office: settings.money || !settings.business ? 'Money' : 'Business', street: 'Errands', kid: children.length === 1 ? child.name : 'Kids', me: 'Me' };
  const titles: Record<RoomId, string> = { kitchen: 'Kitchen', living: 'Living room', office: 'Office', street: 'Street', kid: children.length === 1 ? `${child.name}’s room` : 'Kids’ room', me: 'My room' };
  const shown = rooms.filter((r) => (r !== 'kid' || children.length) && (r !== 'office' || settings.money || settings.business));
  const here = shown[Math.min(at, shown.length - 1)];
  const where = (titles_: string[]) => (titles_.length ? roomFor(titles_[0]) : null);
  const people = [{ id: me.id, in: where(mine.map((a) => a.title)) }, ...(partner ? [{ id: partner.id, in: where(theirs.map((a) => a.title)) }] : [])];

  const arrive = (i: number) => {
    if (heading.current !== null) { if (i === heading.current) heading.current = null; return; }
    if (i !== at && i >= 0 && i < shown.length) setAt(i);
  };
  const jump = (i: number) => {
    tick();
    if (i === at) return;
    heading.current = i;
    setAt(i);
    // One room further slides. Further away is simply there.
    pager.current?.scrollTo({ x: i * size.width, animated: Math.abs(i - at) === 1 });
  };
  const during = day.slots.find((s) => !s.done && s.from <= minute && s.to > minute && !s.forKids && !s.child && (!s.person || s.person === me.id));
  const next = day.slots.find((s) => !s.done && s.from > minute);
  const line = mine[0] ? { k: 'Now', t: mine[0].title } : during ? { k: 'Now', t: during.title } : next ? { k: toTime(next.from), t: next.title } : { k: 'Today', t: 'Nothing else planned' };
  const timer = timers.filter((t) => t.ends !== null).sort((a, b) => a.ends! - b.ends!)[0];

  return (
    <View testID="house" style={{ flex: 1, backgroundColor: '#07080d' }} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize({ width, height }); }}>
      {size.width ? (
        <ScrollView ref={pager} horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScrollBeginDrag={() => { heading.current = null; }}
          onScroll={(e) => { arrive(Math.round(e.nativeEvent.contentOffset.x / size.width)); }} style={{ flex: 1 }}>
          {shown.map((r, i) => <View key={r} style={{ width: size.width, height: size.height, overflow: 'hidden' }}>{Math.abs(i - at) < 2 ? <Room id={r} things={things[r]} size={size} active={i === at} calm={Boolean(settings.style.migraine)} /> : null}</View>)}
        </ScrollView>
      ) : null}
      <Shade height={insets.top + 128} />
      <Shade height={insets.bottom + 190} up />

      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 6, left: 16, right: 14, gap: 8 }}>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }} pointerEvents="box-none">
            <T kind="heading" size={25} color={light} accessibilityRole="header" numberOfLines={1} style={{ lineHeight: 36 }}>{titles[here]}</T>
            <Press accessibilityRole="button" accessibilityLabel={`${line.k}: ${line.t}. Open today`} onPress={() => openToday()} hitSlop={{ top: 4, bottom: 8 }} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, minHeight: 32, maxWidth: '100%' }}>
              <T kind="label" size={16} color="#ffd693">{line.k}</T><T size={17} color={light} numberOfLines={1} style={{ flexShrink: 1 }}>{line.t}</T><Icon name="chevron-right" size={16} color="#ffd693" />
            </Press>
          </View>
          {timer ? <Timing timer={timer} onPress={to('clock')} /> : null}
          <MorePanel>{(open) => <Press accessibilityRole="button" accessibilityLabel="Everything else" onPress={open} style={styles.round}><Icon name="grid" size={19} color={gold} /></Press>}</MorePanel>
          <AccountButton alone />
        </View>
        {partner && theirs.length ? (
          <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}>
            <Avatar id={partner.id} size={26} /><T size={16} color={light} numberOfLines={1}>{`${partner.display_name}: ${theirs[0].title}`}</T>
          </View>
        ) : null}
        <SilentLine />
        {silent ? null : <UpdateCard />}
        <PartnerTag />
        {silent ? null : <SeriousBanner />}
      </View>

      <View pointerEvents="box-none" style={{ position: 'absolute', right: 14, bottom: insets.bottom + nav + 14, gap: 12, alignItems: 'center' }}>
        {settings.style.flow?.off ? null : <Press accessibilityRole="button" accessibilityLabel="Talk to Flow" onPress={() => { tick(); setTalking(true); }} style={styles.round}><Octopus size={30} color={gold} eyes="#141826" /></Press>}
        <Press accessibilityRole="button" accessibilityLabel="Add something" onPress={() => { tick(); openAdd({ kind: here === 'street' ? 'buy' : 'todo' }); }} style={styles.add}><Icon name="plus" size={28} color="#171522" /></Press>
      </View>

      <View accessibilityRole="tablist" accessibilityLabel="Rooms" style={{ position: 'absolute', left: 4, right: 4, bottom: insets.bottom + 4, height: nav, flexDirection: 'row', justifyContent: 'center' }}>
        {shown.map((r, i) => {
          const on = r === here;
          const wide = Math.min(58, ((size.width || 360) - 20) / shown.length - 4);
          const dot = (r === 'living' && turn) || (r === 'kid' && waiting > 0);
          return (
            <Press key={r} accessibilityRole="tab" accessibilityLabel={`${names[r]}, ${titles[r].toLowerCase()}${people.filter((p) => p.in === r).map((p) => (p.id === me.id ? ', you are here' : `, ${partner!.display_name} is here`)).join('')}`} accessibilityState={{ selected: on }} aria-selected={on}
              onPress={() => jump(i)} style={{ flex: 1, maxWidth: 74, alignItems: 'center', justifyContent: 'flex-end', gap: 2 }}>
              <Cell width={wide} fill={on ? '#1f2438' : '#12141ff0'} line={on ? gold : '#d9b98155'}><Icon name={icons[r]} size={22} color={on ? gold : '#b9b3c0'} /></Cell>
              <T kind="label" size={size.width < 390 ? 11 : 12.5} color={on ? light : '#b9b3c0'} numberOfLines={1} allowFontScaling={false}>{names[r]}</T>
              <View pointerEvents="none" style={{ position: 'absolute', top: 2, right: 2, flexDirection: 'row' }}>{people.filter((p) => p.in === r).map((p) => <View key={p.id} style={{ marginLeft: -7 }}><Avatar id={p.id} size={23} ring="#10121d" /></View>)}</View>
              {dot ? <View style={[styles.dot, { top: 6, left: 6 }]} /> : null}
            </Press>
          );
        })}
      </View>

      {inside && size.width ? <KitchenOpen what={inside} size={size} calm={Boolean(settings.style.migraine)} onClose={() => setInside(null)} /> : null}
      {dinner ? <MealSheet start={dinner} onClose={() => setDinner(null)} /> : null}
      {talking ? <FlowChat path="/home" onClose={() => setTalking(false)} /> : null}
      {day.sheets}
    </View>
  );
}

/** One room, with what can be opened in it. */
function Room({ id, things, size, active, calm }: { /** For a migraine: less light. */ calm: boolean; id: RoomId; things: Thing[]; size: { width: number; height: number }; active: boolean }) {
  const width = Math.max(size.width, (size.height * 1000) / tall);
  const height = (width * tall) / 1000;
  const scale = width / 1000;
  return (
    <View testID={`room-${id}`} aria-hidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'} style={{ position: 'absolute', left: (size.width - width) / 2, top: (size.height - height) * 0.22, width, height }}>
      <Image source={roomPictures[id]} style={StyleSheet.absoluteFill} contentFit="fill" transition={120} />
      {things.map((t) => [...(t.words ? [{ on: t.on, words: t.words }] : []), ...(t.also ?? [])].map((w) => <Writing key={w.on} on={surfaces[id][w.on]} words={w.words} scale={scale} />))}
      {id === 'living' ? <Hands scale={scale} /> : null}
      {calm ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20, 20, 26, 0.4)' }]} /> : null}
      {things.map((t) => (
        <Pressable key={t.on} testID={`on-${t.on}`} accessibilityRole="button" accessibilityLabel={t.label} onPress={t.open} style={({ pressed }) => [spotOf(surfaces[id][t.on], scale), { borderRadius: 14, backgroundColor: pressed ? 'rgba(255, 226, 174, 0.2)' : undefined }]}>
          {t.dot ? <View style={[styles.dot, { top: 2, right: 2 }]} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** The clock on the wall goes. */
function Hands({ scale }: { scale: number }) {
  const now = new Date(useNow());
  const minutes = now.getMinutes();
  const at = spotOf(surfaces.living.clockface, scale, 0);
  return (
    <View pointerEvents="none" aria-hidden style={at}>
      <Svg width={at.width} height={at.height} viewBox="-50 -50 100 100">
        <Path d="M0 5V-22" stroke="#171522" strokeWidth={5} strokeLinecap="round" transform={`rotate(${(now.getHours() % 12) * 30 + minutes / 2})`} />
        <Path d="M0 6V-34" stroke="#171522" strokeWidth={3} strokeLinecap="round" transform={`rotate(${minutes * 6})`} />
        <Circle r={3.5} fill="#171522" />
      </Svg>
    </View>
  );
}

/** A timer that runs, in every room. */
function Timing({ timer, onPress }: { timer: Parameters<typeof timerName>[0]; onPress: () => void }) {
  const now = useNow();
  return <Press accessibilityRole="button" accessibilityLabel={`${timerName(timer)}: open the clock`} onPress={onPress} style={[styles.round, { width: 'auto', paddingHorizontal: 12, flexDirection: 'row', gap: 6 }]}><Icon name="clock" size={15} color={gold} /><T strong size={16} color={light} allowFontScaling={false}>{countdown(timeLeft(timer, now))}</T></Press>;
}

/** So that the letters over the picture can be read. */
const Shade = ({ height, up }: { height: number; up?: boolean }) => (
  <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, height, ...(up ? { bottom: 0 } : { top: 0 }) }}>
    <Svg width="100%" height="100%"><Defs><LinearGradient id={up ? 'up' : 'down'} x1="0" x2="0" y1={up ? '1' : '0'} y2={up ? '0' : '1'}><Stop offset="0" stopColor="#07080d" stopOpacity={0.9} /><Stop offset="0.5" stopColor="#07080d" stopOpacity={0.55} /><Stop offset="1" stopColor="#07080d" stopOpacity={0} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${up ? 'up' : 'down'})`} /></Svg>
  </View>
);

/** What there is to go out for. */
function Errands() {
  const { me } = useCouple();
  const finish = useFinishTask();
  const out = (useOpenTasks().data ?? []).filter((t) => (!t.assigned_to || t.assigned_to === me.id) && isErrand(t.title));
  return (
    <View style={{ gap: space.l }}>
      <View>
        {out.map((t) => <Item key={t.id} title={t.title} detail={t.due_on === today() ? 'Today' : t.due_on === addDays(today(), 1) ? 'Tomorrow' : undefined} check={`Complete ${t.title}`} asks onCheck={() => finish(t)} />)}
        {out.length ? null : <T>Nothing to go out for.</T>}
      </View>
      <T kind="small">To-dos like “post the parcel” or “pick up the cake” come here by themselves.</T>
      <Ways ways={[{ icon: 'check-square', label: 'All to-dos', href: '/household/tasks' }]} />
    </View>
  );
}

/** A corner of the child's room: what it is for, and the phone handed over right there. */
function KidCorner({ says, page }: { says: string; page: Parameters<typeof beginAt>[0] }) {
  const children = useChildren().data ?? [];
  const progress = useKidProgress().data ?? [];
  const { start, sheet } = useStartKids();
  return (
    <View style={{ gap: space.l }}>
      <T>{says}</T>
      {children.map((c) => (
        <View key={c.id} style={{ gap: space.s }}>
          <T kind="small">{`${children.length > 1 ? `${c.name}. ` : ''}${week(c, progress)}`}</T>
          <Button icon="play" label={`Hand the phone to ${c.name}`} onPress={() => { beginAt(page); start(c.id); }} />
        </View>
      ))}
      <Ways ways={[{ icon: 'eye', label: 'What they see', href: '/kids' }]} />
      {sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#141826e6', borderWidth: 1.2, borderColor: '#d9b98166', alignItems: 'center', justifyContent: 'center' },
  add: { width: 56, height: 56, borderRadius: 28, backgroundColor: gold, alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)' },
  dot: { position: 'absolute', width: 13, height: 13, borderRadius: 7, backgroundColor: '#ff8a5c', borderWidth: 2, borderColor: '#10121d' },
});
