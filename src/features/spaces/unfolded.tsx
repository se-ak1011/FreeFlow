import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { cardsOf, type Widget } from '@/components/layout';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import type { PageKey } from '@/components/templates';
import { Bare, Button, Icon, T, useAccent, type IconName } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { Picker } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';
import { useBusinessCalendar } from '@/features/business/use-calendar';
import { WeekCard } from '@/features/calendar/week-card';
import { useLists, useOpenTasks } from '@/features/dashboard/data';
import { useKidsWaiting } from '@/features/kids/api';
import { usePresentMoney } from '@/features/money/present';
import { addDays, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import type { SpaceId } from './summaries';
import { useBusinessWidgets, useHouseholdWidgets, useMeWidgets, usWidgets, useTaxWidgets } from './widgets';

/** What is in a space, as lines that unfold in turn. The same cards as on its own page, in the same order. */
export const unfolded: Record<SpaceId, () => ReactNode> = {
  household: Household,
  calendar: Week,
  us: Us,
  money: Money,
  me: Me,
  business: Business,
  tax: Tax,
};

function Week() { return <Bare value><WeekCard /></Bare>; }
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
  const { jobs, prices, wanted } = useKidsWaiting();
  const waiting = jobs.length + prices.length + wanted.length;
  return <Lines page="household" widgets={useHouseholdWidgets()} notes={{ tasks: tasks ? `${tasks} to do` : '', shopping: toBuy ? `${toBuy} to buy` : '', kids: waiting ? `${waiting} waiting` : '' }} />;
}

function Money() {
  const { widgets, sheet } = usePresentMoney();
  return (
    <View>
      <Lines page="money" widgets={widgets} />
      <Way icon="trending-up" title="Future" href={{ pathname: '/money', params: { time: 'future' } }} />
      <Way icon="home" title="Generational" href={{ pathname: '/money', params: { time: 'generations' } }} />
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
  return (
    <View>
      {cardsOf(settings.layouts, page).map(({ id }) => { const widget = widgets[id]; return !widget ? null : widget.href ? <Way key={id} icon={widget.icon} title={widget.title} href={widget.href} /> : <Line key={id} widget={widget} note={notes[id]} />; })}
    </View>
  );
}

function Line({ widget, note }: { widget: Widget; note?: string }) {
  const colors = useColors();
  const accent = useAccent();
  const [open, setOpen] = useState(false);
  // Stays there once it has been open, so that closing it doesn't lose half a sentence.
  const [used, setUsed] = useState(false);
  return (
    <View style={[styles.line, { borderColor: colors.line }]}>
      <Press accessibilityRole="button" accessibilityLabel={`${open ? 'Fold up' : 'Unfold'} ${widget.title}`} accessibilityState={{ expanded: open }} aria-expanded={open}
        onPress={() => { tick(); setUsed(true); setOpen(!open); }} style={styles.head}>
        <Icon name={widget.icon} size={18} color={accent.strong} />
        <T style={{ flex: 1 }}>{widget.title}</T>
        {note ? <T kind="small" size={13}>{note}</T> : null}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={17} color={colors.muted} />
      </Press>
      {used ? (
        <View style={[styles.inside, { borderColor: colors.line }, !open && { display: 'none' }]}>
          <Bare value>{typeof widget.node === 'function' ? widget.node('ring') : widget.node}</Bare>
        </View>
      ) : null}
    </View>
  );
}

function Way({ icon, title, href }: { icon: IconName; title: string; href: Href }) {
  const colors = useColors();
  const accent = useAccent();
  return (
    <Press accessibilityRole="button" accessibilityLabel={`Open ${title}`} onPress={() => { tick(); router.push(href); }} style={[styles.line, styles.head, { borderColor: colors.line }]}>
      <Icon name={icon} size={18} color={accent.strong} /><T style={{ flex: 1 }}>{title}</T><Icon name="chevron-right" size={17} color={colors.muted} />
    </Press>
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
