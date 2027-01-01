import { use, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLayout, type Widget } from '@/components/layout';
import { useTint } from '@/components/look';
import { premiumSpaces } from '@/components/premium';
import { cardTones } from '@/components/templates';
import { Press } from '@/components/motion';
import { Bare, Icon, useLook, type IconName } from '@/components/ui';
import type { Aim } from '@/features/add/sort';
import { useClockSummary } from '@/features/clock/card';
import { PileCard } from '@/features/dashboard/pile-card';
import { useMyTabs } from '@/features/kids/use-tabs';
import { useDots } from '@/features/news/api';
import { NotesCard } from '@/features/notes/notes-card';
import { useSettings } from '@/features/account/session';
import { homeTop } from '@/features/day/home-top';
import { useSilent } from '@/features/reminders/store';
import { tick } from '@/lib/haptics';
import type { Placed } from '@/lib/types';
import type { Accent } from '@/theme';
import { CellRows, HomeView, type Cell } from './home-view';
import { Over } from './panel';
import { TodayButton, useOpenToday } from './today';
import { Controller, GamesPopup } from '@/features/games/cells';
import { useMatches } from '@/features/games/rivals/api';
import { ClockPopup, popups, SleepPopup } from './popups';
import { useSummaries, type SpaceId, type Summary } from './summaries';

/** What someone most likely adds from there. The others have their own ways to add. */
const aims: Record<string, Aim> = { household: { kind: 'todo', only: ['todo', 'buy'] }, kids: { kind: 'job' }, money: { kind: 'money' }, notes: { kind: 'note' }, business: { kind: 'work' } };

interface Space { title: string; icon: IconName; inside: ReactNode }
const clock: Space = { title: 'Clock', icon: 'clock', inside: <ClockPopup /> };

/** Everything that opens over Home with one press. */
function useSpaces(): Record<string, Space> {
  const spaces: Record<string, Space> = { clock, notes: { title: 'Quick notes', icon: 'edit-3', inside: <Bare value><NotesCard /></Bare> } };
  for (const { area, title, icon } of useMyTabs()) {
    // Tax pot is inside Business.
    if (area === 'home' || area === 'tax') continue;
    const Inside = popups[area];
    spaces[area] = { title, icon, inside: <Inside /> };
  }
  return spaces;
}

/** These as cells, with how each is doing. */
function useCells(spaces: Record<string, Space>, cards: Pick<Placed, 'id' | 'tone'>[]): Cell[] {
  const { accents } = useLook();
  const tint = useTint();
  const over = use(Over);
  const summaries: Record<string, Summary | undefined> = { ...useSummaries(), clock: useClockSummary() };
  const dots = useDots();
  return cards.filter((c) => spaces[c.id]).map((c) => {
    const { title, icon, inside } = spaces[c.id];
    const [summary, dot] = [summaries[c.id], dots[c.id as SpaceId]];
    // The colour someone chose for it, else its own.
    const accent = { ...(c.id in accents ? accents[c.id as SpaceId] : accents.home), ...tint(cardTones[c.id] ?? 'violet', c.tone, c.id) } as Accent;
    return {
      id: c.id, title, icon, summary, dot, accent, premium: premiumSpaces.includes(c.id),
      label: `Open ${title}${summary ? `: ${summary.detail}` : ''}${dot ? `, ${dot.count} ${dot.level === 'red' ? 'urgent' : 'for you'}` : ''}`,
      onPress: () => { tick(); over({ id: c.id, title, icon, accent, node: inside, aim: aims[c.id] }); },
    };
  });
}

/** With every space of the bottom row in use, today is a cell as well, so that both rows have four. Else it is a button at the top. */
function useTodayCell(): boolean {
  const { start, top } = useDayLook();
  const has = useMyTabs().map((t) => t.area);
  return start === 'picture' && (top === 'rings' || top === 'honeycomb') && (['us', 'me', 'money', 'business'] as const).every((a) => has.includes(a));
}
const useDayLook = () => { const { start } = useLook(); return { start, top: homeTop(useSettings().settings.style) }; };
/** At the top of Home, unless today has a cell. */
export const TodayAtTop = () => (useTodayCell() ? null : <TodayButton />);

/** Home with the day and every space, which someone can put in another order. */
export function useStart(/** How tall what comes before the picture is. */ above: number) {
  const spaces = useSpaces();
  const widgets: Record<string, Widget> = {
    piles: { title: 'My chart', icon: 'pie-chart', full: true, node: (chart) => <PileCard chart={chart} /> },
    ...Object.fromEntries(Object.entries(spaces).map(([id, { title, icon }]) => [id, { title, icon, full: true, colour: true, node: null }])),
  };
  return useLayout('start', widgets, undefined, (cards) => <Board cards={cards} spaces={spaces} above={above} />);
}

function Board({ cards, spaces, above }: { above: number; cards: Placed[]; spaces: Record<string, Space> }) {
  const { gap, accents } = useLook();
  const over = use(Over);
  const summary = useClockSummary();
  const own = useCells(spaces, cards);
  const [asCell, openToday] = [useTodayCell(), useOpenToday()];
  const at = own.findIndex((c) => c.id === 'calendar') + 1;
  const cells = !asCell ? own : [...own.slice(0, at), { id: 'today', title: 'Today', icon: 'list' as const, label: 'Today: your schedule and to-dos', accent: accents.home, onPress: openToday }, ...own.slice(at)];
  const chart = cards.find((c) => c.id === 'piles');
  return (
    <View style={{ flexGrow: 1, gap }}>
      <HomeView cells={cells} above={above} clock={{ says: summary?.mini && summary.short !== 'Counting' && summary.short !== 'Paused' ? summary.short ?? '' : '', open: () => { tick(); over({ id: 'clock', title: clock.title, icon: clock.icon, accent: accents.home, node: clock.inside }); } }} />
      {chart ? <PileCard chart={chart.chart ?? 'ring'} /> : null}
    </View>
  );
}

/** Opens one of the spaces over Home by its name, for a Home that has no cells. */
export function useOpenSpace() {
  const spaces = useSpaces();
  const over = use(Over);
  const { accents } = useLook();
  return (id: string) => {
    if (id === 'sleep') return over({ id, title: 'Sleep', icon: 'moon', accent: accents.home, node: <SleepPopup /> });
    if (id === 'games') return over({ id, title: 'Games', icon: 'grid', sign: (color) => <Controller size={34} color={color} />, accent: accents.home, node: <GamesPopup /> });
    const space = spaces[id];
    if (space) over({ id, title: space.title, icon: space.icon, accent: id in accents ? accents[id as SpaceId] : accents.home, node: space.inside, aim: aims[id] });
  };
}

/** Every space as a honeycomb, for a Home with someone's own cards: whatever is on it, everything is one press away. */
export function SpacesComb() {
  const spaces = useSpaces();
  const cells = useCells(spaces, Object.keys(spaces).filter((id) => id !== 'notes').map((id) => ({ id })));
  // The clock last: it is the only one that isn't a space.
  return <CellRows cells={[...cells.filter((c) => c.id !== 'clock'), ...cells.filter((c) => c.id === 'clock')]} />;
}

/** The moon at the top of Home: quiet, the sleep schedule and the alarms. */
export function SleepButton() {
  const { accents, colors } = useLook();
  const over = use(Over);
  const accent = accents.home;
  const on = useSilent();
  return (
    <Press accessibilityRole="button" accessibilityLabel={`Sleep and alarms${on ? '. Do Not Disturb is on' : ''}`} hitSlop={4} onPress={() => { tick(); over({ id: 'sleep', title: 'Sleep', icon: 'moon', accent, node: <SleepPopup /> }); }}
      style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: on ? accent.fill : colors.line, backgroundColor: on ? accent.fill : colors.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="moon" size={18} color={on ? accent.on : accent.strong} />
    </Press>
  );
}

/** Something to do for in between, next to the moon. */
export function GamesButton() {
  const { accents, colors } = useLook();
  const over = use(Over);
  const accent = accents.home;
  // A dot when the other one has made a move in one of them.
  const turn = useMatches().waiting.length > 0;
  return (
    <Press accessibilityRole="button" accessibilityLabel={turn ? 'Games: it’s your turn' : 'Games'} hitSlop={4} onPress={() => { tick(); over({ id: 'games', title: 'Games', icon: 'grid', sign: (color) => <Controller size={34} color={color} />, accent, node: <GamesPopup /> }); }}
      style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Controller size={21} color={accent.strong} />
      {turn ? <View testID="game-turn" style={{ position: 'absolute', top: 0, right: 0, width: 11, height: 11, borderRadius: 6, borderWidth: 1.5, borderColor: accent.page, backgroundColor: accent.fill }} /> : null}
    </Press>
  );
}
