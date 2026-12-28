import { router } from 'expo-router';
import { createContext, use, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { UrgencyDot } from '@/components/badge';
import { Whole, Wholes } from '@/components/board';
import { cardsOf, type Widget } from '@/components/layout';
import { useColors } from '@/components/look';
import { Lock } from '@/components/premium';
import { Depth, usePin } from '@/components/pinned';
import { Press } from '@/components/motion';
import type { PageKey } from '@/components/templates';
import { Bare, Button, Icon, Seen, T, useAccent, useLit } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { Picker } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';
import { useBusinessCalendar } from '@/features/business/use-calendar';
import { WeekCard } from '@/features/calendar/week-card';
import { useLists, useOpenTasks } from '@/features/dashboard/data';
import { ChildView } from '@/features/kids/child-view';
import { KidsLines } from '@/features/kids/start';
import { useDots } from '@/features/news/api';
import { usePresentMoney } from '@/features/money/present';
import { addDays, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import type { SpaceId } from './summaries';
import { futureWidgets, generationsWidgets, useBusinessWidgets, useHouseholdWidgets, useMeWidgets, usWidgets, useTaxWidgets } from './widgets';

/** Whether what matters most in a space is open from the start. */
export const First = createContext(false);
const firsts = ['tasks', 'shopping', 'todos', 'mood', 'month', 'suggestions', 'checkin', 'tax'];

/** What is in a space, as lines that unfold in turn. The same cards as on its own page, in the same order. */
export const unfolded: Record<SpaceId, () => ReactNode> = {
  household: Household,
  calendar: Week,
  kids: Kids,
  us: Us,
  money: Money,
  me: Me,
  business: Business,
  tax: Tax,
};

function Week() { return <Bare value><WeekCard /></Bare>; }
function Kids() {
  return <View><KidsLines /><Line widget={{ title: 'What they see', icon: 'eye', node: <Bare value={false}><ChildView /></Bare> }} /></View>;
}
function Us() { return <Lines page="us" widgets={usWidgets} />; }
function Me() { return <Lines page="me" widgets={useMeWidgets()} />; }
function Business() {
  const todos = useBusinessChoice().business?.business_tasks.filter((t) => !t.completed_at).length;
  const week = useBusinessCalendar().between(today(), addDays(today(), 6)).length;
  return <Work page="business" widgets={useBusinessWidgets()} notes={{ todos: todos ? `${todos} to do` : '', calendar: week ? `${week} this week` : '' }} />;
}
function Tax() { return <Work page="tax" widgets={useTaxWidgets()} />; }

function Household() {
  const tasks = useOpenTasks().data?.length;
  const toBuy = (useLists().data ?? []).flatMap((l) => l.shopping_items).filter((i) => !i.purchased_at).length;
  return <Lines page="household" widgets={useHouseholdWidgets()} notes={{ tasks: tasks ? `${tasks} to do` : '', shopping: toBuy ? `${toBuy} to buy` : '' }} />;
}

function Money() {
  const { widgets, sheet } = usePresentMoney();
  return (
    <View>
      <Lines page="money" widgets={widgets} />
      <Line premium widget={{ title: 'Future', icon: 'trending-up', node: <Lines page="future" widgets={futureWidgets} /> }} />
      <Line premium widget={{ title: 'Generational', icon: 'home', node: <Lines page="generations" widgets={generationsWidgets} /> }} />
      {sheet}
    </View>
  );
}

function Work({ page, widgets, notes }: { page: 'business' | 'tax'; widgets: Record<string, Widget | false>; notes?: Record<string, string> }) {
  const { list, business, choose } = useBusinessChoice();
  return (
    <View style={{ gap: space.s }}>
      <Bare value><Picker list={list} business={business} choose={choose} /></Bare>
      <Lines page={page} widgets={widgets} notes={notes} />
    </View>
  );
}

function Lines({ page, widgets, notes = {} }: { page: PageKey; widgets: Record<string, Widget | false>; notes?: Record<string, string> }) {
  const { settings } = useCouple();
  const dots = useDots();
  const first = use(First);
  // The light leads on to the line it is about.
  const lit = page === 'household' && dots.household?.level === 'red' ? 'tasks' : page === 'business' && dots.business?.level === 'red' ? 'todos' : null;
  return (
    <View>
      {cardsOf(settings.layouts, page).map(({ id }) => { const widget = widgets[id]; return !widget ? null : <Line key={id} first={first && firsts.includes(id)} widget={widget} note={notes[id]} urgent={id === lit} whole={id === 'codes' ? '/locked' : id === 'wallet' ? '/wallet' : undefined} />; })}
    </View>
  );
}

function Line({ widget, note, urgent, whole, premium, first = false }: { widget: Widget; first?: boolean; /** Wears a tiny lock. */ premium?: boolean; note?: string; urgent?: boolean; /** Its page, for a card that is only the way there. */ whole?: string }) {
  const colors = useColors();
  const accent = useAccent();
  const light = useLit();
  const [open, setOpen] = useState(first);
  // Stays there once it has been open, so that closing it doesn't lose half a sentence.
  const [used, setUsed] = useState(first);
  const seen = use(Seen) && open;
  const Page = use(Wholes)[whole ?? ''];
  const depth = use(Depth);
  const box = usePin(seen, { title: widget.title, icon: widget.icon, color: accent.strong, glaze: accent.glaze, fold: () => setOpen(false) });
  return (
    <View ref={box} collapsable={false} style={[styles.line, { borderColor: colors.line }]}>
      <Press accessibilityRole="button" accessibilityLabel={`${open ? 'Fold up' : 'Unfold'} ${widget.title}`} accessibilityState={{ expanded: open }} aria-expanded={open}
        onPress={() => { tick(); setUsed(true); setOpen(!open); }} testID={urgent ? 'lit' : undefined} style={[styles.head, urgent && light]}>
        <Icon name={widget.icon} size={18} color={accent.strong} />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}><T style={{ flexShrink: 1 }}>{widget.title}</T>{premium ? <Lock /> : null}</View>
        {urgent ? <UrgencyDot value="red" size={13} /> : null}
        {note ? <T kind="small" size={13}>{note}</T> : null}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={17} color={colors.muted} />
      </Press>
      {used ? (
        <View style={[styles.inside, { borderColor: colors.line }, !open && { display: 'none' }]}>
          <Seen value={seen}><Depth value={depth + 1}>{Page ? <Whole page={Page} /> : <Bare value>{typeof widget.node === 'function' ? widget.node('ring') : widget.node}</Bare>}</Depth></Seen>
        </View>
      ) : null}
    </View>
  );
}

/** To the space's own page. */
export const OpenPage = ({ area, title }: { area: SpaceId; title: string }) => (
  <Button small kind="plain" label={`Open the ${title} page`} onPress={() => router.push(`/${area}`)} />
);

const styles = StyleSheet.create({
  line: { borderTopWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 50 },
  inside: { marginLeft: 8, paddingLeft: space.m, paddingBottom: space.m, borderLeftWidth: 2, marginBottom: space.s },
});
