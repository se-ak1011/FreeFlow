import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';
import { DateField, TimeField } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Icon, T, useAccent, useLook, type IconName } from '@/components/ui';
import { Listening, useSay } from '@/components/voice';
import { useCouple, useMine } from '@/features/account/session';
import { useBusinessChoice } from '@/features/business/choice';
import { EntrySheet } from '@/features/business/sheets';
import { TodoSheet } from '@/features/business/todos';
import { useMyBusinesses } from '@/features/business/whose';
import { EventSheet } from '@/features/calendar/sheets';
import { useLists } from '@/features/dashboard/data';
import { useMinute } from '@/features/day/minute';
import { toMinute, toTime } from '@/features/day/plan';
import { useDay } from '@/features/day/use-day';
import { useAsk } from '@/features/clock/allowed';
import { TaskSheet } from '@/features/home/parts';
import { isSerious } from '@/features/home/serious';
import { useChildren } from '@/features/kids/api';
import { MoneySheet } from '@/features/money/money-sheet';
import { GoalSheet } from '@/features/us/goal-sheet';
import { useAction } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { pounds } from '@/lib/money';
import { radius, space, urgencies } from '@/theme';
import { entryOf, eventOf, moneyOf, put, taskOf, todoOf } from './save';
import { ready, understand, whenText, type Aim, type Kind, type Understood } from './sort';

const kinds: Record<Kind, { label: string; icon: IconName; hint: string }> = {
  todo: { label: 'To-do', icon: 'check-square', hint: 'Laundry' },
  event: { label: 'Event', icon: 'calendar', hint: 'Dentist friday at 3' },
  buy: { label: 'Shopping', icon: 'shopping-cart', hint: 'Milk, eggs and bread' },
  money: { label: 'Money', icon: 'credit-card', hint: 'Phone £9.99 a month' },
  note: { label: 'Note', icon: 'edit-3', hint: 'Write it down' },
  sticky: { label: 'Sticky note', icon: 'send', hint: 'Something nice' },
  timer: { label: 'Timer', icon: 'clock', hint: '10 min' },
  journal: { label: 'Journal', icon: 'book-open', hint: 'How was today?' },
  goal: { label: 'Goal', icon: 'flag', hint: 'What are you working towards?' },
  job: { label: 'Kids’ job', icon: 'star', hint: 'Tidy your toys' },
  work: { label: 'Work to-do', icon: 'briefcase', hint: 'Order boxes' },
  plan: { label: 'Work event', icon: 'calendar', hint: 'Market saturday at 9' },
  entry: { label: 'Work money', icon: 'trending-up', hint: 'Sold candles £40' },
};
const atHome: Kind[] = ['todo', 'event', 'buy', 'money', 'note', 'sticky', 'timer', 'journal', 'goal', 'job', 'work', 'plan', 'entry'];
const atWork: Kind[] = ['work', 'plan', 'entry', 'todo', 'event', 'note', 'buy', 'money', 'timer'];
const business = (kind: Kind) => kind === 'work' || kind === 'plan' || kind === 'entry';
/** What gets done whenever there is room, unless someone gives it a time. */
const loose = (kind: Kind) => kind === 'todo' || kind === 'work';

/** When a to-do is for. `by`: that is the last day, and nobody plans it but them. */
type When = 'any' | 'today' | 'tomorrow' | 'day' | 'by';
const whens: { value: When; label: string }[] = [{ value: 'any', label: 'Whenever' }, { value: 'today', label: 'Today' }, { value: 'tomorrow', label: 'Tomorrow' }, { value: 'day', label: 'Day' }, { value: 'by', label: 'Deadline' }];

/** One line that adds anything: type it, press return, and it is where it belongs. `sheet` is the full form, for who wants more. */
export function useAddLine(aim: Aim, { autoFocus, extra, onFull, quiet }: { /** Only the line itself, until someone is in it. */ quiet?: boolean; autoFocus?: boolean; /** Next to More. */ extra?: ReactNode; /** For what has a form of its own elsewhere. */ onFull?: (u: Understood) => void } = {}): { line: ReactNode; sheet: ReactNode } {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const { lettering, mode } = useLook();
  const { me, partner, couple, people, relationshipId, partnerName, settings } = useCouple();
  const mine = useMine();
  const lists = useLists().data ?? [];
  const children = useChildren().data ?? [];
  const own = useMyBusinesses();
  const choice = useBusinessChoice().business;
  const firm = own.find((b) => b.id === choice?.id) ?? own[0];
  const minute = useMinute();
  const { act, busy } = useAction();
  const ask = useAsk();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<Kind | null>(null);
  /** What someone set by hand goes before what the words say. */
  const [set, setSet] = useState<{ day?: string | null; minute?: number | null; when?: When; who?: string | null; direction?: 'in' | 'out'; child?: string | null }>({});
  const say = useSay({ value: text, onChangeText: setText, maxLength: 2000 });
  const [added, setAdded] = useState<{ says: string; undo: (() => Promise<unknown>) | null; id?: string; loose?: boolean; by?: boolean } | null>(null);
  const [full, setFull] = useState(false);
  const [inIt, setInIt] = useState(false);

  const now = today();
  const read = understand(text, { today: now, now: minute, aim, chosen, partner: partner?.display_name });
  const possible = (kind: Kind) => (business(kind) ? Boolean(settings.business && firm) : kind === 'sticky' ? Boolean(couple && partner) : kind === 'job' ? children.length > 0 : true);
  const kind: Kind = possible(read.kind) ? read.kind : read.kind === 'plan' ? 'event' : read.kind === 'entry' ? 'money' : 'todo';
  const free = loose(kind);
  const tomorrow = addDays(now, 1);
  // Someone who looks at another day means that day.
  const said = read.day ?? (aim.day && aim.day !== now ? aim.day : null);
  const when: When = set.when ?? (read.by || (read.minute === null && isSerious({ title: read.title, due_on: null })) ? 'by' : !said ? 'any' : said === now ? 'today' : said === tomorrow ? 'tomorrow' : 'day');
  const day = !free ? (set.day !== undefined ? set.day : read.day) : when === 'any' ? null : when === 'today' ? now : when === 'tomorrow' ? tomorrow : set.day ?? said;
  const timed = when !== 'any' && when !== 'by';
  // The time someone tapped only counts once they say it is for a day.
  const at = free && !timed ? null : set.minute !== undefined ? set.minute : read.minute ?? (free && set.when && day === (aim.day ?? now) ? read.offer : null);
  const u: Understood = { ...read, kind, day, minute: at, by: free && when === 'by', direction: set.direction ?? read.direction };
  const who = set.who !== undefined ? set.who : aim.who ?? null;
  const child = set.child !== undefined ? set.child : null;
  const can = ready(u) && (!free || when === 'any' || day !== null);
  const order = (business(aim.kind) ? atWork : atHome).filter(possible);
  // What it is stands first, so nobody has to look for it.
  const shown = [kind, ...order.filter((k) => k !== kind && (!aim.only || aim.only.includes(k)))];

  const clear = () => { setText(''); setSet({}); };
  const add = async () => {
    if (!can) return;
    let made: Awaited<ReturnType<typeof put>> | undefined;
    if (!await act(async () => { made = await put(u, { me: me.id, shared: relationshipId, mine: mine.relationshipId, who, child, business: firm, list: lists[0], couple }); })) return;
    success();
    if (kind === 'timer') void ask('timer');
    const what = kind === 'buy' ? u.items.join(', ') : kind === 'timer' ? `${u.length} min${u.title ? `, ${u.title}` : ''}` : u.amount !== null && (kind === 'money' || kind === 'entry') ? `${u.title}, ${pounds(u.amount)}` : u.title;
    const when = kind === 'event' || kind === 'plan' || (free && day) ? `. ${u.by ? 'By ' : ''}${whenText(day, at, now)}` : '';
    setAdded({ says: `${kinds[kind].label}: ${what}${when}`, undo: made?.undo ?? null, id: made?.id, loose: free && at === null && (day === null || day === now), by: u.by });
    // The next one can be anything again. Only shopping goes on: that comes in rows.
    if (kind !== 'buy') setChosen(null);
    clear();
    input.current?.focus();
  };
  const undo = async () => { const last = added; if (last?.undo && await act(last.undo)) { tick(); setAdded(null); } };

  const chip = (key: string, icon: IconName | null, label: string, says: string, onPress: () => void) => (
    <Press key={key} accessibilityRole="button" accessibilityLabel={says} hitSlop={4} onPress={() => { tick(); onPress(); }} style={[styles.chip, { borderColor: colors.line }]}>
      {icon ? <Icon name={icon} size={14} color={accent.strong} /> : null}
      <T kind="small" size={13.5} color={colors.ink}>{label}</T>
    </Press>
  );
  const next = <V,>(all: V[], value: V) => all[(all.indexOf(value) + 1) % all.length];
  const whose = [null, ...children.map((c) => c.id)];
  const hasFull = free || kind === 'event' || kind === 'plan' || kind === 'money' || kind === 'entry' || kind === 'goal' || (kind === 'note' && Boolean(onFull));
  const line = (
    <View style={{ gap: space.s }}>
      {added && !text ? (
        <View style={styles.added} accessibilityLiveRegion="polite">
          <Icon name="check-circle" size={17} color={urgencies[0][mode].strong} />
          <View style={{ flex: 1 }}>
            <T kind="small" size={13.5} color={colors.ink} numberOfLines={2}>{added.says}</T>
            {added.by ? <T kind="small" size={12.5}>It waits in a banner on Home until you add it to a day.</T> : added.loose && added.id ? <Fitted id={added.id} /> : null}
          </View>
          {added.undo ? <Press accessibilityRole="button" accessibilityLabel="Undo" hitSlop={10} disabled={busy} onPress={() => void undo()}><T kind="small" strong size={13.5} color={accent.strong}>Undo</T></Press> : null}
        </View>
      ) : null}
      <View style={[styles.field, { borderColor: text ? accent.strong : colors.line, backgroundColor: colors.well }]}>
        <Icon name={kinds[kind].icon} size={18} color={accent.strong} />
        <TextInput ref={input} autoFocus={autoFocus} accessibilityLabel="Add anything" placeholder={quiet && !inIt ? `Add to it: ${kinds[kind].hint.toLowerCase()}` : kinds[kind].hint} placeholderTextColor={colors.muted} value={text} onChangeText={setText} onFocus={() => setInIt(true)} maxLength={2000}
          returnKeyType="done" submitBehavior="submit" onSubmitEditing={() => void add()} style={[styles.input, { color: colors.ink, fontFamily: lettering.body, fontSize: 16.5 * lettering.bodyScale }]} />
        {text ? null : <Press accessibilityRole="button" accessibilityLabel="Say it" disabled={say.state !== 'idle'} hitSlop={4} onPress={say.start} style={styles.send}><Icon name="mic" size={19} color={accent.strong} /></Press>}
        <Press accessibilityRole="button" accessibilityLabel="Add it" accessibilityState={{ disabled: !can || busy }} disabled={!can || busy} hitSlop={6} onPress={() => void add()} style={[styles.send, can ? accent.solid : { backgroundColor: accent.soft, opacity: 0.6 }]}>
          <Icon name="arrow-up" size={20} color={can ? accent.on : colors.muted} />
        </Press>
      </View>
      {say.state === 'recording' ? <Listening say={say} /> : null}
      {quiet && !inIt && !text ? null : <><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" accessibilityRole="radiogroup" accessibilityLabel="What is it?" contentContainerStyle={{ gap: 6 }}>
        {shown.map((k) => (
          <Press key={k} accessibilityRole="radio" accessibilityLabel={kinds[k].label} accessibilityState={{ checked: k === kind }} aria-checked={k === kind} onPress={() => { tick(); setChosen(k); }}
            style={[styles.chip, k === kind ? [accent.solid, { borderColor: accent.fill }] : { borderColor: colors.line }]}>
            <Icon name={kinds[k].icon} size={14} color={k === kind ? accent.on : colors.muted} />
            <T kind="small" size={13.5} strong={k === kind} color={k === kind ? accent.on : colors.ink}>{kinds[k].label}</T>
          </Press>
        ))}
      </ScrollView>
      {free ? (
        <View style={styles.whens} accessibilityRole="radiogroup" accessibilityLabel="When">
          {whens.map(({ value, label }) => {
            const on = value === when;
            return (
              <Press key={value} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); setSet({ ...set, when: value }); }}
                style={[styles.chip, styles.when, { borderColor: on ? accent.strong : colors.line }, on && { backgroundColor: accent.soft }]}>
                <T kind="small" size={13} strong={on} color={colors.ink}>{label}</T>
              </Press>
            );
          })}
        </View>
      ) : null}
      {(free && when !== 'any') || kind === 'event' || kind === 'plan' ? (
        <View style={{ flexDirection: 'row', gap: space.s }}>
          {!free || when === 'day' || when === 'by' ? <DateField label={u.by ? 'Until when?' : 'Day'} value={day} onChange={(v) => v && setSet({ ...set, day: v })} /> : null}
          {free && !timed ? null : <TimeField label={free ? 'Time (optional)' : 'Time'} value={at === null ? null : toTime(at)} onChange={(v) => setSet({ ...set, minute: v === null ? null : toMinute(v) })} />}
        </View>
      ) : null}
      <View style={styles.row}>
        {(kind === 'todo' || (kind === 'event' && mine.relationshipId === relationshipId)) && people.length ? chip('who', 'user', people.find((p) => p.value === who)!.label, `Who is it for? ${people.find((p) => p.value === who)!.label}`, () => setSet({ ...set, who: next(people.map((p) => p.value), who) })) : null}
        {kind === 'money' || kind === 'entry' ? chip('way', u.direction === 'in' ? 'arrow-down-left' : 'arrow-up-right', u.direction === 'in' ? 'Coming in' : 'Going out', `${u.direction === 'in' ? 'Coming in' : 'Going out'}. Change`, () => setSet({ ...set, direction: u.direction === 'in' ? 'out' : 'in' })) : null}
        {kind === 'job' && children.length > 1 ? chip('child', 'user', children.find((c) => c.id === child)?.name ?? 'All the kids', 'Whose job is it?', () => setSet({ ...set, child: next(whose, child) })) : null}
        {hasFull && (kind !== 'note' || onFull) ? chip('more', 'sliders', 'More', 'More options', () => { if (kind === 'note') onFull!(u); else setFull(true); }) : null}
        {extra}
      </View>
      {kind === 'note' || kind === 'journal' ? <T kind="small" size={13}>Only you can see this.</T> : kind === 'sticky' ? <T kind="small" size={13}>{`It hangs on ${partnerName}’s Home until they swipe it away.`}</T>
        : (kind === 'money' || kind === 'entry') && text && !u.amount ? <T kind="small" size={13}>How much? For example £9.99.</T> : null}</>}
    </View>
  );

  const close = () => { setFull(false); clear(); };
  const sheet = !full ? null
    : kind === 'todo' ? <TaskSheet initial={taskOf(u, who)} at={at === null ? undefined : toTime(at)} onClose={close} />
    : kind === 'work' ? <TodoSheet initial={todoOf(u, firm!.id)} at={at === null ? undefined : toTime(at)} onClose={close} />
    : kind === 'event' ? <EventSheet initial={eventOf(u, who)} onClose={close} />
    : kind === 'plan' ? <EventSheet initial={{ ...eventOf(u, null), tag_id: firm!.id }} businesses={own} onClose={close} />
    : kind === 'money' ? <MoneySheet initial={{ ...moneyOf(u), repeats: read.amount === null ? 'monthly' : u.repeats }} onClose={close} />
    : kind === 'entry' ? <EntrySheet initial={entryOf(u, firm!)} onClose={close} />
    : <GoalSheet initial={{ kind: 'goal', category: 'communication', title: u.title, description: '', target_on: null }} onClose={close} />;
  return { line, sheet };
}

/** Where the day found room for it. */
function Fitted({ id }: { id: string }) {
  const now = useDay(today());
  const next = useDay(addDays(today(), 1), null, now.later);
  const own = (s: { id: string }) => s.id === id;
  const [slot, later] = [now.slots.find(own), next.slots.find(own)];
  return <T kind="small" size={12.5}>{slot ? `Fits in today at ${toTime(slot.from)}. If you don’t get to it, it moves along.` : later ? `Fits in tomorrow at ${toTime(later.from)}.` : 'The next days are full enough. It comes up as soon as there’s room.'}</T>;
}

const useStyles = themed(() => ({
  added: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 34 },
  field: { flexDirection: 'row', alignItems: 'center', gap: space.s, borderWidth: 1.5, borderRadius: radius.pill, paddingLeft: 14, paddingRight: 6, minHeight: 52 },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 0, outlineWidth: 0, ...(Platform.OS === 'web' && { outlineStyle: 'none' }) } as object,
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 12, borderRadius: 19, borderWidth: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  /** All five next to each other, also on a small phone. */
  whens: { flexDirection: 'row', gap: 4 },
  when: { flexGrow: 1, flexShrink: 1, justifyContent: 'center', paddingHorizontal: 3 },
}));
