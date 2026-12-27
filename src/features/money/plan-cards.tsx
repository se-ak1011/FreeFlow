import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useState } from 'react';
import { Avatar } from '@/components/account-button';
import { BoardCard, Few, Hint, Item, More, QuickAdd } from '@/components/board';
import { Chips, Field, Segments, SwitchRow } from '@/components/forms';
import { useColors } from '@/components/look';
import { Card, Icon, Progress, T, useAccent } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { useMoney, usePots, useSteps } from '@/features/dashboard/data';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { site } from '@/lib/links';
import { parseAmount, pounds, roughly } from '@/lib/money';
import type { Horizon, Pot } from '@/lib/types';
import { space } from '@/theme';
import { setStep, type PotDraft } from './api';
import { GrowthChart } from './growth-chart';
import { averageMonth, enoughFor, grown, ideas, kindOf, monthsBetween, outlook, potAfter, rules, spendable, steps, targetPlan, worth, yearsUntil } from './plans';
import { newPot, PotSheet } from './pot-sheet';
import { leftOver, targetText } from './targets';
import { longWait, targetsOf } from './think';
import { ThinkSheet } from './think-sheet';
import { Lock } from '@/components/premium';

const inYears = (years: number) => (years === 0 ? 'already' : years === 1 ? 'in about a year' : `in about ${years} years`);
const Disclaimer = ({ children }: { children: string }) => <T kind="small" size={12}>{children}</T>;

/** Everything put away and owed, added up. */
export function PotsCard() {
  const { couple } = useMine();
  const pots = usePots().data ?? [];
  const [editing, setEditing] = useState<PotDraft | null>(null);
  const line = (p: Pot) => {
    const debt = kindOf(p).group === 'debt';
    return <Item key={p.id} title={`${p.title}, ${debt ? '-' : ''}${pounds(p.balance)}`} detail={[p.title === kindOf(p).label ? null : kindOf(p).label, p.monthly ? `${debt ? '-' : '+'}${pounds(p.monthly)} a month` : null].filter(Boolean).join(', ') || undefined}
      onPress={() => setEditing(p)} end={p.owner_id ? <Avatar id={p.owner_id} size={22} /> : null} />;
  };
  const debts = pots.filter((p) => kindOf(p).group === 'debt');
  return (
    <BoardCard title={couple ? 'What we have' : 'What I have'} icon="archive" tone="indigo" addLabel={couple ? 'Add what we have or owe' : 'Add what I have or owe'} onAdd={() => setEditing(newPot('savings'))}>
      {pots.length ? (
        <>
          <T kind="heading" size={28} accessibilityRole="none">{pounds(worth(pots))}</T>
          {debts.length ? <T kind="small" size={13}>{couple ? 'after what we owe' : 'after what I owe'}</T> : null}
          <Few items={[...pots.filter((p) => !debts.includes(p)), ...debts]} max={5}>{line}</Few>
        </>
      ) : <Hint>Savings, ISAs, pensions, a home, and what you owe. Rough numbers are fine: they make the Future page work.</Hint>}
      {editing ? <PotSheet initial={editing} onClose={() => setEditing(null)} /> : null}
    </BoardCard>
  );
}

const spans = [{ value: 5, label: '5' }, { value: 10, label: '10' }, { value: 20, label: '20' }, { value: 30, label: '30 years' }] as const;
const extras = [{ value: 0, label: 'Nothing extra' }, { value: 50, label: '£50 a month' }, { value: 100, label: '£100' }, { value: 250, label: '£250' }, { value: 500, label: '£500' }, { value: -1, label: 'My own' }];

/** Where the pots are heading, and what investing something extra would do. */
export function OutlookCard() {
  const { couple } = useMine();
  const pots = spendable(usePots().data ?? []);
  const [years, setYears] = useState<number>(20);
  const [extra, setExtra] = useState(0);
  const [once, setOnce] = useState('');
  const [monthly, setMonthly] = useState('');
  const [real, setReal] = useState(true);
  const more = extra === -1 ? { now: parseAmount(once) ?? 0, monthly: parseAmount(monthly) ?? 0 } : { now: 0, monthly: extra };
  const points = outlook(pots, years, more, real);
  const without = outlook(pots, years, { now: 0, monthly: 0 }, real)[years].likely;
  const gain = points[years].likely - without;
  const any = pots.length > 0 || more.now > 0 || more.monthly > 0;
  return (
    <Card style={{ padding: space.m }}>
      <T kind="heading">{couple ? 'Where we’re heading' : 'Where I’m heading'}</T>
      <Segments name="How far ahead" options={spans} value={years as 5} onChange={setYears} />
      {any ? <GrowthChart key={years} points={points} /> : <T kind="small">Pick an amount below to see what it could become, or add what you have under Present.</T>}
      <Chips label={couple ? 'And if we invest…' : 'And if I invest…'} options={extras} value={extra} onChange={setExtra} />
      {extra === -1 ? (
        <View style={{ flexDirection: 'row', gap: space.m }}>
          <View style={{ flex: 1 }}><Field label="Once, £" placeholder="1,000" keyboardType="decimal-pad" value={once} onChangeText={setOnce} maxLength={13} /></View>
          <View style={{ flex: 1 }}><Field label="Each month, £" placeholder="75" keyboardType="decimal-pad" value={monthly} onChangeText={setMonthly} maxLength={11} /></View>
        </View>
      ) : null}
      {gain > 0 ? <T>{`${[more.now ? `${pounds(more.now)} now` : '', more.monthly ? `${pounds(more.monthly)} a month` : ''].filter(Boolean).join(' and ')} could add about ${roughly(gain)} in ${years} years.`}</T> : null}
      <SwitchRow title="In today’s money" detail="Takes off rising prices, 2% a year" on={real} onChange={setReal} />
      <Disclaimer>An estimate, not a promise. Extra money is counted at 5% a year; the band shows 2% to 8%. Investments can lose value. The home you live in is left out.</Disclaimer>
    </Card>
  );
}

const hints: Record<Horizon, string> = {
  present: 'New shoes, a laptop. Add what it costs and see when you can get it.',
  future: 'A bike, a trip, a car. Add what it costs and see when you can get it.',
  generations: 'A house, land. Add what it costs and see when you’d get there.',
};

function Think({ label, about, onPress }: { label: string; about?: string; onPress: () => void }) {
  const accent = useAccent();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={about ? `${label}: ${about}` : label} hitSlop={6} onPress={() => { tick(); onPress(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5 }}>
      <Icon name="message-circle" size={14} color={accent.strong} />
      <T kind="small" size={13} strong color={accent.strong}>{label}</T>
      <Lock />
    </Pressable>
  );
}

/** What you're saving for on this page, and when there is enough. */
export function TargetsCard({ on }: { on: Horizon }) {
  const colors = useColors();
  const all = usePots().data ?? [];
  const pots = all.filter((p) => p.target && p.horizon === on);
  const [editing, setEditing] = useState<PotDraft | null>(null);
  /** A target, or all of them. */
  const [thinking, setThinking] = useState<string | 'all' | null>(null);
  const now = today();
  const free = leftOver(useMoney().data ?? [], all, now);
  const blank = newPot('savings', { horizon: on });
  return (
    <BoardCard title="Savings targets" icon="target" tone="violet" addsInside addLabel="New savings target" onAdd={() => setEditing(blank)}>
      {pots.map((p) => (
        <View key={p.id} style={{ gap: space.xs, paddingBottom: space.s }}>
          <Item title={p.title} onPress={() => setEditing(p)} end={<T kind="small" size={13} strong color={colors.ink}>{pounds(p.balance)} of {pounds(p.target!)}</T>} />
          <Progress done={p.balance} total={p.target!} tone="violet" label={`${p.title}: ${Math.round(targetPlan(p, now).share * 100)}%`} />
          <T kind="small" size={13} color={colors.ink}>{targetText(p, free, now)}</T>
          {p.balance >= p.target! ? null : <Think label={longWait(p, free, now) ? 'That’s a long wait. Think it through?' : 'Think it through'} about={p.title} onPress={() => setThinking(p.id)} />}
        </View>
      ))}
      {pots.length ? null : <Hint>{hints[on]}</Hint>}
      <QuickAdd label="Save for something" maxLength={100} onAdd={async (title) => { setEditing({ ...blank, title }); return true; }} />
      {pots.length && targetsOf(all).length > 1 ? <Think label="Which should come first?" onPress={() => setThinking('all')} /> : null}
      {editing ? <PotSheet target initial={editing} onClose={() => setEditing(null)} onThink={(id) => { setEditing(null); setThinking(id); }} /> : null}
      {thinking ? <ThinkSheet id={thinking === 'all' ? null : thinking} onClose={() => setThinking(null)} /> : null}
    </BoardCard>
  );
}

const shares = [{ value: 3, label: '3%, careful' }, { value: 4, label: '4%, common' }, { value: 5, label: '5%, bold' }] as const;

/** How much money would keep today's outgoings going without working for it. */
export function EnoughCard() {
  const colors = useColors();
  const items = useMoney().data ?? [];
  const all = usePots().data ?? [];
  const [share, setShare] = useState<3 | 4 | 5>(4);
  const { outgoing } = averageMonth(items, today());
  const pots = spendable(all);
  const have = worth(pots);
  const amount = enoughFor(outgoing, share);
  const years = yearsUntil(pots, amount);
  const ready = all.filter((p) => kindOf(p).group === 'cash').reduce((sum, p) => sum + p.balance, 0);
  return (
    <Card style={{ padding: space.m }}>
      <T kind="heading">Enough to live on</T>
      {outgoing ? (
        <>
          <T kind="small">You spend about {pounds(Math.round(outgoing))} in an average month. To keep that up from your money alone, you’d need about</T>
          <T kind="title" size={32} accessibilityRole="none">{roughly(amount)}</T>
          <Progress done={Math.max(0, have)} total={amount} tone="violet" label={`${Math.max(0, Math.round((have / amount) * 100))}% of it`} />
          <T kind="small" color={colors.ink}>{have > 0 ? `You have ${roughly(have)} of it. ` : ''}{years === null ? 'At this pace it isn’t in sight yet. Every bit you put in brings it closer.' : years === 0 ? 'You’re there already!' : `At this pace you’d have it ${inYears(years)}.`}</T>
          <T kind="small" color={colors.ink}>{ready ? `Without any income, your cash lasts ${ready / outgoing < 1 ? 'less than a month' : ready / outgoing < 1.95 ? 'about a month' : `about ${Math.floor(ready / outgoing + 0.05)} months`}.` : 'Add your savings under Present to see how long they’d last.'}</T>
          <More label="How this works">
            <Chips label="Used up each year" options={shares} value={share} onChange={(v) => setShare(v)} />
            <Disclaimer>If you use about 4% of invested money a year, it has often lasted thirty years or more, because the rest keeps growing. The lower the share, the safer. Before tax, in today’s money, and without a State Pension, which would lower what you need.</Disclaimer>
          </More>
        </>
      ) : <T kind="small">Add your outgoing money under Present, and this works out how much money would keep it going.</T>}
    </Card>
  );
}

/** Rules of thumb that fit the numbers. */
export function IdeasCard() {
  const colors = useColors();
  const list = ideas(useMoney().data ?? [], usePots().data ?? [], today());
  return (
    <Card style={{ padding: space.m }}>
      <T kind="heading">Worth a look</T>
      <Few items={list} max={3}>
        {(i) => (
          <View key={i.id} style={styles.idea}>
            <T kind="label">{i.title}</T>
            <T kind="small" color={colors.ink}>{i.text}</T>
            {i.link ? <ReadMore link={i.link} about={i.title} /> : null}
          </View>
        )}
      </Few>
      <Disclaimer>General information for the UK, tax year 2026/27, worked out from your own numbers. It isn’t personal financial advice. For big decisions, talk to an adviser who is on the FCA register.</Disclaimer>
    </Card>
  );
}

const ReadMore = ({ link, about }: { link: string; about: string }) => (
  <T kind="small" size={13} strong accessibilityRole="link" accessibilityLabel={`${about}: read more at ${site(link)}`} style={{ textDecorationLine: 'underline', paddingVertical: 4 }} onPress={() => void Linking.openURL(link)}>Read more at {site(link)}</T>
);

/** What is put away for the children, and what it could be when they turn 18. */
export function ChildrenCard() {
  const colors = useColors();
  const pots = (usePots().data ?? []).filter((p) => kindOf(p).group === 'child');
  const [editing, setEditing] = useState<PotDraft | null>(null);
  const now = today();
  return (
    <BoardCard title="For the children" icon="gift" tone="lilac" addLabel="Add savings for a child" onAdd={() => setEditing(newPot('junior_isa'))}>
      {pots.map((p) => {
        const months = p.target_on ? monthsBetween(now, p.target_on) : 0;
        const range = kindOf(p).invested ? `, between ${roughly(potAfter(p, months, -3))} and ${roughly(potAfter(p, months, 3))}` : '';
        return (
          <View key={p.id} style={styles.idea}>
            <Item title={p.title} detail={`${kindOf(p).label}, ${pounds(p.balance)} now${p.monthly ? `, +${pounds(p.monthly)} a month` : ''}`} onPress={() => setEditing(p)} />
            {months ? <T kind="small" color={colors.ink}>At 18: about <T kind="label">{roughly(potAfter(p, months))}</T>{range}.</T> : <T kind="small">Add when they turn 18 to see what it could become.</T>}
          </View>
        );
      })}
      {pots.length ? null : <Hint>{`£25 a month from birth, at 5% a year, could be about ${roughly(grown(0, 25, 5, 216))} at 18.`}</Hint>}
      {pots.length ? <Disclaimer>Estimates at the growth you filled in, before rising prices. Investments can lose value.</Disclaimer> : null}
      <More label="What are the options?">
        <Option title="Junior ISA" text={`Free of tax, up to ${pounds(rules.juniorIsa)} a year for each child, on top of your own ISAs. It’s locked until 18, and then it’s theirs.`} link="https://www.gov.uk/junior-individual-savings-accounts" />
        <Option title="Child’s pension" text="Pay in up to £2,880 a year and tax relief makes it £3,600. They can’t reach it until they near retirement." />
        <Option title="Savings in your name" text="You stay in charge of when and how much. It counts as your money, also for tax." />
      </More>
      {editing ? <PotSheet initial={editing} onClose={() => setEditing(null)} /> : null}
    </BoardCard>
  );
}

const Option = ({ title, text, link }: { title: string; text: string; link?: string }) => {
  const colors = useColors();
  return (
  <View><T kind="label">{title}</T><T kind="small" color={colors.ink}>{text}</T>{link ? <ReadMore link={link} about={title} /> : null}</View>
);
};

/** Everything there would be to pass on, now and later. */
export function EstateCard() {
  const { couple } = useMine();
  const colors = useColors();
  const pots = usePots().data ?? [];
  const [years, setYears] = useState<number>(20);
  const later = outlook(pots, years, { now: 0, monthly: 0 }, true)[years].likely;
  return (
    <Card style={{ padding: space.m }}>
      <T kind="heading">{couple ? 'What we’d pass on' : 'What I’d pass on'}</T>
      {pots.length ? (
        <>
          <View style={styles.pair}>
            <View style={{ flex: 1 }}><T kind="small" size={13}>Today</T><T kind="heading" size={24} accessibilityRole="none">{roughly(worth(pots))}</T></View>
            <View style={{ flex: 1 }}><T kind="small" size={13}>In {years} years, at this pace</T><T kind="heading" size={24} accessibilityRole="none">{roughly(later)}</T></View>
          </View>
          <Segments name="How far ahead" options={spans} value={years as 5} onChange={setYears} />
          <T kind="small">Everything together, home and pensions included, minus what you owe. In today’s money.</T>
        </>
      ) : <T kind="small">Add what you have under Money, and this shows what the next generation could start with.</T>}
      <More label="Tax on what you leave">
        <T kind="small" color={colors.ink}>{`Up to ${pounds(rules.inheritance)} per person is free of Inheritance Tax, and up to ${pounds(rules.homeToChildren)} more if a home goes to children or grandchildren. Above that it’s usually 40%. These limits are set until April 2031.`}</T>
        <T kind="small" color={colors.ink}>What married partners and civil partners leave each other is free of it. That isn’t so for partners who aren’t married. From 6 April 2027 most unused pensions count too.</T>
        <ReadMore link="https://www.gov.uk/inheritance-tax" about="Inheritance Tax" />
      </More>
      <Disclaimer>An estimate and general information, not advice.</Disclaimer>
    </Card>
  );
}

/** The things to arrange once, to tick off together. */
export function StepsCard() {
  const colors = useColors();
  const { relationshipId, people } = useMine();
  const couple = people.length > 0;
  const { act } = useAction();
  const done = new Set((useSteps().data ?? []).map((s) => s.step));
  const [open, setOpen] = useState<string | null>(null);
  const count = steps.filter((s) => done.has(s.id)).length;
  return (
    <BoardCard title={couple ? 'To arrange together' : 'To arrange'} icon="check-square" tone="periwinkle">
      <T kind="small" size={13}>{count ? `${count} of ${steps.length} done. ` : ''}No rush: one at a time is plenty. Tap one to read about it.</T>
      {steps.map((s) => (
        <View key={s.id}>
          <Item title={s.title} done={done.has(s.id)} check={`${done.has(s.id) ? 'Reopen' : 'Finish'} ${s.title}`} onCheck={() => act(() => setStep(relationshipId, s.id, !done.has(s.id)))} onPress={() => setOpen(open === s.id ? null : s.id)} />
          {open === s.id ? <View style={{ paddingLeft: 34 }}><T kind="small" color={colors.ink}>{s.text}</T>{s.link ? <ReadMore link={s.link} about={s.title} /> : null}</View> : null}
        </View>
      ))}
    </BoardCard>
  );
}

const styles = StyleSheet.create({
  idea: { gap: 2, paddingBottom: space.xs },
  pair: { flexDirection: 'row', gap: space.m },
});
