import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/account-button';
import { Press } from '@/components/motion';
import { Icon, T, useLook, type IconName } from '@/components/ui';
import { onlyMe, useCouple, useMine } from '@/features/account/session';
import { put } from '@/features/add/save';
import { ready, understand, whenText, type Kind, type Understood } from '@/features/add/sort';
import { howLong as goingOn } from '@/features/busy/busy';
import { useBusy } from '@/features/busy/provider';
import { useMyBusinesses } from '@/features/business/whose';
import type { Entry } from '@/features/calendar/entries';
import { useCalendar } from '@/features/calendar/use-calendar';
import { useAsk } from '@/features/clock/allowed';
import { countdown, timeLeft, timerName, type Timer } from '@/features/clock/clock';
import { SilentLine } from '@/features/clock/quiet';
import { pressTimer, startTimer, useClock, useNow } from '@/features/clock/store';
import { useLists, useSuggestions } from '@/features/dashboard/data';
import { answerWant, saveMark } from '@/features/day/api';
import { LeftSheet, useLeft } from '@/features/day/left';
import { toTime, type Slot } from '@/features/day/plan';
import { SlotSheet, useTickSlot } from '@/features/day/slot-sheet';
import { useDay, type Day } from '@/features/day/use-day';
import { callFlow, useMorning } from '@/features/day/use-morning';
import { PartnerTag } from '@/features/energy/cards';
import { FlowChat } from '@/features/flow/chat';
import { Octopus } from '@/features/flow/octopus';
import { Controller } from '@/features/games/cells';
import { useMatches } from '@/features/games/rivals/api';
import { saveEvent } from '@/features/home/api';
import { SeriousBanner } from '@/features/home/serious-banner';
import { useChildren, useKidsWaiting } from '@/features/kids/api';
import { AskPin } from '@/features/locked/lock';
import { unlockMoney, useMoneyOpen } from '@/features/locked/money';
import { useSilent } from '@/features/reminders/store';
import { useOpenSpace } from '@/features/spaces/start';
import { useSpot } from '@/features/tour/spots';
import { UpdateCard } from '@/features/update/card';
import { suggest } from '@/features/us/api';
import { AskTalkSheet } from '@/features/us/ask-talk';
import { ideaStage } from '@/features/us/ideas';
import { SuggestionSheet, SuggestSheet } from '@/features/us/suggestions';
import { useAction } from '@/lib/data';
import { addDays, addMonths, dayLabel, daysBetween, fromDay, monthLabel, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { run, supabase } from '@/lib/supabase';
import type { Activity, Suggestion } from '@/lib/types';
import { space } from '@/theme';
import { useTones, type Tone, type Tones } from './colours';
import { after, ahead, at, back, bitsOf, dayOf, day_, freeTimes, howLong, inDay, isQuestion, pieceOf, rowsOf, shown, type Bit, type Row } from './days';
import { useHeld } from './held';
import { iconOf } from './icons';
import { useKitchenLens, useMoneyLens, useNotesLens, type Lens, type LensId, type Line, type Thing } from './lenses';
import { Month, Week } from './month';
import { MorePanel } from './more';
import { angleOf, middleOf, minuteAt, minuteFrom, mod, only, partAt, settledGroups, type Groups } from './round';
import { BitSheet, OneTimer } from './sheets';
import { Stage, type Mark, type Ring } from './stage';

type Undo = (() => Promise<unknown>) | null;
type Said = { text: string; undo?: Undo } | null;
type Open = { is: 'bit'; bit: Bit } | { is: 'slot'; bit: Bit } | { is: 'idea'; of: Suggestion } | { is: 'note' | 'date' | 'talk' | 'left' } | { is: 'pin'; lens: LensId } | { is: 'timer'; id: string } | { is: 'flow'; begin: string };
/** A name for the kids' ring. */
const kidsId = 'kids';

/** Home as rings that are clocks: one for each of them, together or apart, and everything on its own time. The same rings show the money, the kitchen and the rest. */
export function TogetherHome() {
  const { me, partner: other, couple, settings } = useCouple();
  const partner = couple ? other : null;
  const children = useChildren().data ?? [];
  const now = today();
  /** The first of the two days that are on the clock and in the list, counted from today. */
  const [base, setBase] = useState(0);
  const [all0, all1, here] = [useDay(addDays(now, base)), useDay(addDays(now, base + 1)), useDay(now)];
  const ideas = useSuggestions().data ?? [];
  const people = { me: me.id, partner: partner?.id ?? null, kids: children.length > 0 };
  const asked = !partner ? [] : ideas.filter((s) => s.asks && s.day && s.starts && ['answer', 'waiting'].includes(ideaStage(s, me.id))).flatMap((s): Bit[] => {
    const away = daysBetween(now, s.day!);
    const from = away * day_ + Number(s.starts!.slice(0, 2)) * 60 + Number(s.starts!.slice(3, 5));
    return away === base || away === base + 1 ? [{ id: `idea:${s.id}`, title: s.title, from, to: from + 30, rings: ['partner', 'me'], asks: true }] : [];
  });
  const at_ = useBusy();
  const doing = { me: at_.mine.map((a) => a.title), partner: at_.theirs.map((a) => a.title) };
  const bits = [...bitsOf(all0.slots, base, people, doing), ...bitsOf(all1.slots, base + 1, people), ...asked].sort((a, b) => a.from - b.from);
  // The same list as before keeps its drawing.
  const key = JSON.stringify(bits);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is what is in `bits`, which is made anew each time
  const kept = useMemo(() => bits, [key]);
  const lenses: Partial<Record<LensId, Lens>> = {
    money: useMoneyLens(), kitchen: useKitchenLens(), notes: useNotesLens(),
  };
  if (!settings.money) delete lenses.money;
  const rings: Ring[] = [
    ...(children.length ? [{ id: kidsId, label: children.length === 1 ? children[0].name : 'Kids', tone: 'kids' as const }] : []),
    ...(partner ? [{ id: 'partner', label: partner.display_name, tone: 'partner' as const }] : []), { id: 'me', label: 'You', tone: 'me' as const },
  ];
  return (
    <>
      <Board days={[all0, all1]} here={here} base={base} onBase={setBase} bits={kept} rings={rings} lenses={lenses} childIds={children.map((c) => c.id)} ideas={ideas} />
      {here.sheets}{base ? all0.sheets : null}{all1.sheets}
      {Object.values(lenses).map((l) => <View key={l.title}>{l.sheet}</View>)}
    </>
  );
}

const words: Record<Kind, string> = { todo: 'To-do', event: 'In the calendar', buy: 'To buy', money: 'Money', note: 'Note', sticky: 'Sticky note', timer: 'Timer', journal: 'Journal', goal: 'Goal', job: 'Job', work: 'Business to-do', plan: 'Business calendar', entry: 'Business money' };
/** The row under the clock. What isn't a lens opens over Home, as it always did. */
const row: { id: LensId | 'business' | 'games' | 'us'; label: string; icon: IconName }[] = [{ id: 'money', label: 'Money', icon: 'credit-card' }, { id: 'kitchen', label: 'Kitchen', icon: 'coffee' }, { id: 'business', label: 'Business', icon: 'briefcase' }, { id: 'games', label: 'Games', icon: 'grid' }, { id: 'us', label: 'Us', icon: 'heart' }, { id: 'notes', label: 'Notes', icon: 'edit-3' }];
const isLens = (id: (typeof row)[number]['id']): id is LensId => id === 'money' || id === 'kitchen' || id === 'notes';

function Board({ days, here, base, onBase, bits, rings, lenses, childIds, ideas }: {
  days: [Day, Day]; here: Day; base: number; onBase: (base: number) => void; bits: Bit[]; rings: Ring[]; lenses: Partial<Record<LensId, Lens>>; childIds: string[]; ideas: Suggestion[];
}) {
  const insets = useSafeAreaInsets();
  const tones = useTones();
  const { lettering } = useLook();
  const still = useReducedMotion();
  const { me, partner: other, couple, relationshipId, settings } = useCouple();
  const own = useMine();
  const partner = couple ? other : null;
  const { act, busy } = useAction();
  /** Adding goes by itself and doesn't wait for the rest to load, so that the next thing can be typed right away. */
  const { act: add, busy: saving } = useAction();
  const { mine, theirs, start, stop, working } = useBusy();
  const { timers } = useClock();
  const morning = useMorning();
  const ask = useAsk();
  const silent = useSilent();
  const firm = useMyBusinesses()[0];
  const lists = useLists().data ?? [];
  const waitingKids = useKidsWaiting().count;
  const turn = useMatches().waiting.length > 0;
  const moneyOpen = useMoneyOpen();
  const left = useLeft();
  const openSpace = useOpenSpace();
  const ticks = [useTickSlot(addDays(today(), base), days[0]), useTickSlot(addDays(today(), base + 1), days[1])];
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const now = here.minute ?? 0;
  const [looking, setLooking] = useState<number | null>(null);
  const view = looking ?? now;
  const [lensId, setLens] = useState<LensId | null>(null);
  // What needs the PIN goes away when it locks.
  const lens = lensId && (moneyOpen || lensId !== 'money') ? lenses[lensId] ?? null : null;
  const [part, setPart] = useState<number | null>(null);
  const [kept, setKept] = useState<Record<string, Groups>>({});
  const all = lens?.rings ?? rings;
  const order = all.map((r) => r.id);
  const clocks = !lens;
  const place = lens ? lensId! : 'day';
  const groups = settledGroups(kept[place], order);
  const [front] = groups;
  const inFront_ = front.join();
  /** Whose things are in the middle: your own, until you press the ring of someone else. */
  const [picked, setPicked] = useState('me');
  const seen = front.includes(picked) ? picked : front.includes('me') ? 'me' : front.at(-1)!;
  const own_ = seen === 'me';
  const setGroups = (next: Groups) => { setKept((k) => ({ ...k, [place]: next })); setAdding(null); };
  const [adding, setAdding] = useState<{ ring: string; at: number } | null>(null);
  const [moving, setMoving] = useState<{ id: string; at: number } | null>(null);
  const [drawn, setDrawn] = useState<number | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [said, setSaid] = useState<Said>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const close = () => setOpen(null);

  useEffect(() => { if (!said) return; const timer = setTimeout(() => setSaid(null), 6500); return () => clearTimeout(timer); }, [said]);
  useEffect(() => { const gone = Keyboard.addListener('keyboardDidHide', () => input.current?.blur()); return () => gone.remove(); }, []);

  // Another time -------------------------------------------------------------------
  const frame = useHeld(0);
  const halt = () => cancelAnimationFrame(frame.get());
  useEffect(() => () => cancelAnimationFrame(frame.get()), [frame]);
  const look = (to: number | null) => {
    setLooking(to);
    const day = dayOf(to ?? now);
    if (day !== base) onBase(day);
  };
  /** Glides there, so that it is clear which way time goes. */
  const glide = (to: number | null) => {
    halt();
    const [from, until] = [view, to ?? now];
    let began = 0;
    if (still || Math.abs(until - from) < 1) return look(to);
    const step = (time: number) => { began ||= time; const t = Math.min(1, (time - began) / 520); const e = 1 - (1 - t) ** 3; if (t === 1) return look(to); look(from + (until - from) * e); frame.set(requestAnimationFrame(step)); };
    frame.set(requestAnimationFrame(step));
  };
  const speed = useHeld(0);
  const turnBy = (by: number, to: number, state: 'move' | 'end') => {
    if (lens) { if (state === 'move' && !lens.loose) { const p = partAt(to, lens.parts); if (p !== part) { tick(); setPart(p === lens.on ? null : p); } } return; }
    if (state === 'move') { halt(); speed.set(speed.get() * 0.6 + by * 2 * 0.4); look(view + by * 2); return; }
    let [v, pace] = [view, speed.get()];
    speed.set(0);
    const step = () => { pace *= 0.94; v += pace; const close_ = Math.abs(v - now) < 6; if (Math.abs(pace) < 0.4 || still) return look(close_ ? null : Math.round(v / 5) * 5); look(v); frame.set(requestAnimationFrame(step)); };
    step();
  };
  const today_ = today();
  const shownDay = addDays(today_, dayOf(view));
  const toDayOf = (d: string) => { const away = daysBetween(today_, d); setMonth(null); setLens(null); glide(away === 0 ? null : away * day_ + 9 * 60); };

  // What is on the rings --------------------------------------------------------------
  const things = lens?.things(front) ?? [];
  const here_ = lens ? things.filter((t) => front.includes(t.ring) && Math.round(t.part) === (part ?? lens.on)) : [];
  // The clock only draws itself again every quarter of an hour.
  const quarter = Math.floor(view / 15) * 15;
  const running = here.running.join();
  const next = after(bits, lens ? front : [seen], Math.max(view, now))?.id;
  const clockMarks = useMemo((): Mark[] => bits.filter((b) => shown(b, quarter)).map((b) => {
    const piece = pieceOf(b, quarter);
    const ids = b.rings.filter((r) => rings.some((x) => x.id === r));
    const fixed = b.asks || !movable(b, days[dayOf(b.from) - base]);
    return { id: b.id, rings: ids, icon: b.asks ? 'message-circle' : iconOf(b.title), from: piece.from, to: piece.to, at: piece.at, past: b.done || b.to <= now, still: b.still, asks: b.asks, fixed, next: b.id === next, on: Boolean(b.slot && running.includes(b.slot.id)) || (!b.done && !b.asks && !b.still && b.from <= now && b.to > now) };
  }), [bits, quarter, now, next, running, rings.length, base]); // eslint-disable-line react-hooks/exhaustive-deps -- what else it uses is made anew each time, and changes with these
  const wide = lens ? Math.max(360 / lens.parts, 9) : 0;
  const marks = (!lens ? clockMarks : things.map((t): Mark => {
    const place_ = middleOf(t.part, lens.parts);
    const half = Math.min(lens.parts > 12 ? 15 : 18, Math.max(wide * 0.42, 12)) * (things.length > 30 ? 0.7 : 1);
    return t.share !== undefined ? { id: t.id, rings: [t.ring], icon: t.icon, from: 0.5, to: Math.max(4, t.share * 359), at: Math.max(4, t.share * 359), fixed: true, thick: t.thick }
      : { id: t.id, rings: [t.ring], icon: t.icon, from: mod(place_ - half, 360), to: mod(place_ - half, 360) + 2 * half, at: mod(place_, 360), thick: t.thick, fixed: !t.move, next: t.next };
  })).map((m) => { if (moving?.id !== m.id) return m; const by = (lens ? middleOf(moving.at, lens.parts) : angleOf(moving.at)) - m.at; return { ...m, from: m.from + by, to: m.to + by, at: m.at + by }; });
  const free = useMemo(() => (lens ? undefined : freeTimes(bits, front, Math.max(now, quarter - back), quarter + ahead).map(([a, b]): [number, number] => [angleOf(a), angleOf(a) + (b - a) / 2])), [clocks, bits, inFront_, now, quarter]); // eslint-disable-line react-hooks/exhaustive-deps -- what else it uses is made anew each time, and changes with these

  const openBit = (b: Bit) => {
    tick();
    if (b.asks) { const idea = ideas.find((s) => `idea:${s.id}` === b.id); return idea ? setOpen({ is: 'idea', of: idea }) : undefined; }
    const day = days[dayOf(b.from) - base];
    if (b.slot!.kind === 'event' || b.slot!.kind === 'work') return day?.entries.get(b.slot!.id)?.open();
    setOpen({ is: b.slot!.kind === 'want' ? 'slot' : 'bit', bit: b });
  };
  const press = (id: string) => { if (lens) { tick(); things.find((t) => t.id === id)?.press(); } else { const b = bits.find((x) => x.id === id); if (b) openBit(b); } };

  const move = (id: string, to: number, done: boolean) => {
    if (lens) {
      const t = things.find((x) => x.id === id);
      const p = partAt(to, lens.parts);
      if (!done) { if (moving?.at !== p) tick(); return setMoving({ id, at: p }); }
      const from = Math.round(t?.part ?? 0);
      if (!t?.move || p === from) return setMoving(null);
      return void act(() => t.move!(p)).then((ok) => { setMoving(null); if (ok) { success(); setSaid({ text: `${t.title}: ${lens.name(p)}`, undo: () => t.move!(from) }); } });
    }
    const b = bits.find((x) => x.id === id)!;
    const d = dayOf(b.from);
    const m = Math.max(d * day_, Math.min(d * day_ + 1435, minuteAt(to, moving?.id === id ? moving.at : b.from)));
    if (!done) { if (moving?.at !== m) tick(); return setMoving({ id, at: m }); }
    if (m === b.from) return setMoving(null);
    const day = days[d - base];
    const change = (minute: number) => saveTime(b, day, addDays(today_, d), minute, own.relationshipId, relationshipId);
    void act(() => change(inDay(m))).then((ok) => { setMoving(null); if (ok) { success(); setSaid({ text: `${b.title}: ${toTime(inDay(m))}`, undo: () => change(inDay(b.from)) }); } });
  };
  const undo = async () => { const last = said; if (last?.undo && await act(last.undo)) { tick(); setSaid(null); } };

  // Adding ---------------------------------------------------------------------------
  const startAdding = (ring: string, angle: number) => {
    if (lens) {
      const p = lens.loose ? 0 : partAt(angle, lens.parts);
      if (!lens.add || lens.add.start?.(ring, p)) return;
      tick();
      setAdding({ ring, at: p });
    } else { tick(); setAdding({ ring, at: minuteFrom(angle, Math.floor(Math.max(view - back, view < now || looking !== null ? view - back : now) / 5) * 5) }); }
    input.current?.focus();
  };
  const slideAdding = (to: number) => { if (!adding) return; const p = lens ? partAt(to, lens.parts) : minuteAt(to, adding.at); if (p !== adding.at) { tick(); setAdding({ ...adding, at: p }); } };
  const stopAdding = () => { setAdding(null); setText(''); input.current?.blur(); };
  const addHere = async () => {
    const { ring, at: where } = adding!;
    const title = text.trim();
    let back_: Undo = null;
    if (lens) {
      const missing = lens.add!.missing?.(title, ring);
      if (missing) return setSaid({ text: missing });
      if (!await add(async () => { back_ = await lens.add!.save(title, where, ring); }, () => {})) return;
    } else {
      const day = addDays(today_, dayOf(where));
      const minute = inDay(where);
      if (!await add(async () => {
        if (ring === kidsId) {
          const rows = await run(supabase.from('kid_wants').insert(childIds.map((child_id) => ({ relationship_id: own.relationshipId, child_id, title, picture: null, day, answer: 'yes', at: toTime(minute) }))).select('id').returns<{ id: string }[]>());
          back_ = () => run(supabase.from('kid_wants').delete().in('id', rows.map((r) => r.id)));
          return;
        }
        // The ring says when and for whom, the words what it is.
        const read = understand(title, { today: today_, now, aim: { kind: 'todo', day, minute, on: true }, chosen: null, partner: partner?.display_name });
        const u: Understood = { ...read, kind: read.kind === 'event' ? 'event' : 'todo', title: read.title || title, day, minute, by: false };
        back_ = (await put(u, { me: me.id, shared: relationshipId, mine: own.relationshipId, who: ring === 'partner' ? partner!.id : u.kind === 'event' && partner ? me.id : partner ? me.id : null, child: null, couple })).undo;
      }, () => {})) return;
    }
    success();
    setSaid({ text: lens ? `Added: ${title}` : `${title}, ${whenText(addDays(today_, dayOf(where)), inDay(where), today_).replace(/^./, (c) => c.toLowerCase())}`, undo: back_ });
    stopAdding();
  };
  const send = async () => {
    const line = text.trim();
    if (!line || saving) return;
    if (adding) return addHere();
    if (isQuestion(line) && !settings.style.flow?.off) { setText(''); input.current?.blur(); return setOpen({ is: 'flow', begin: line }); }
    const who = front.length === 1 && front[0] === 'partner' && partner ? partner.id : null;
    const read = understand(line, { today: today_, now, aim: { kind: lens?.aim ?? 'todo', who }, chosen: null, partner: partner?.display_name });
    const plainKind: Kind = read.kind === 'work' && !firm ? 'todo' : read.kind === 'plan' && !firm ? 'event' : read.kind === 'entry' && !firm ? 'money' : (read.kind === 'sticky' && !partner) || (read.kind === 'job' && !childIds.length) ? 'todo' : read.kind;
    const u: Understood = { ...read, kind: plainKind };
    if (!ready(u)) return setSaid({ text: u.kind === 'money' || u.kind === 'entry' ? 'How much is it? Add the amount, like £40.' : u.kind === 'timer' ? 'How long? Like “timer 10 min”.' : 'What is it?' });
    let back_: Undo = null;
    if (!await add(async () => { back_ = (await put(u, { me: me.id, shared: relationshipId, mine: own.relationshipId, who: who === onlyMe ? me.id : who, child: null, business: firm, list: lists[0], couple })).undo; }, () => {})) return;
    success();
    if (u.kind === 'timer') void ask('timer');
    setText('');
    const when = u.day && ['todo', 'work', 'event', 'plan'].includes(u.kind) ? `, ${whenText(u.day, u.minute, today_)}` : '';
    setSaid({ text: `${words[u.kind]}: ${u.kind === 'buy' ? u.items.join(', ') : u.title || `${u.length} min`}${when}`, undo: back_ });
  };

  // The middle -----------------------------------------------------------------------
  const nowBit = (ring: string, time = view) => at(bits, ring, time);
  const activity = mine[0];
  const beside = timers.filter((t) => !mine.some((a) => a.title === t.label));
  /** In the middle only while nothing else is going on, or if it was set for just that. Otherwise it is in the row under the clock. */
  const first = (activity ? timers.filter((t) => t.label === activity.title) : [...timers]).sort((a, b) => (a.ends ?? Infinity) - (b.ends ?? Infinity))[0] as Timer | undefined;
  const withMe = front.includes('me');
  const off = looking !== null;
  const toDo = own_ && !off ? nowBit('me', now) : undefined;
  const startable = toDo?.slot && !activity ? here.startable(toDo.slot) : null;
  /** It goes on until they say that it's done. Nothing rings by itself: that could wake the child who was just put to bed. */
  const begin = (slot: Slot) => { const item = here.startable(slot); if (item) start(item); };
  const middlePress = () => {
    tick();
    if (adding) return stopAdding();
    if (lens) { if (part !== null) return setPart(null); return lens.press ? lens.press(front) : lensId === 'money' ? openSpace(lensId) : lensId === 'kitchen' ? openSpace('household') : undefined; }
    if (off) return glide(null);
    if (!own_) { setPicked('me'); return withMe ? undefined : setGroups(only(order, order)); }
    if (morning.waiting) return callFlow();
    if (activity) { if (!working) stop(activity); return; }
    if (first) return void pressTimer(first.id);
    if (startable && !working) return begin(toDo!.slot!);
    openSpace('clock');
  };
  const quick = (minutes: number) => { tick(); void startTimer(minutes * 60_000); void ask('timer'); };
  const middle = (room: number): ReactNode => {
    const say = (lines: Line[]) => <Lines lines={lines} room={room} tones={tones} />;
    if (drawn !== null) return say([{ text: String(drawn), size: 44, tone: 'gold', heading: true }, { text: 'minutes', size: 16 }]);
    if (adding || moving) { const where = (adding ?? moving)!.at; return say(lens ? [{ text: lens.loose ? 'New' : lens.name(where), size: 32, tone: 'gold', heading: true }] : [{ text: toTime(inDay(where)), size: 34, tone: 'gold', heading: true }, ...(dayOf(where) !== 0 ? [{ text: dayLabel(addDays(today_, dayOf(where))), size: 15 }] : [])]); }
    if (lens) return say(lens.middle(front, part ?? lens.on, here_));
    const tone = toneOf(seen);
    const who = own_ ? '' : rings.find((x) => x.id === seen)?.label ?? '';
    const real = off ? undefined : own_ ? activity : seen === 'partner' ? theirs[0] : [...mine, ...theirs].find((a) => bits.some((b) => b.slot?.forKids && b.title === a.title));
    /** Who it is done with. */
    const beside_ = real && bits.find((b) => b.slot?.forKids && b.title === real.title);
    const along = beside_ ? (seen === kidsId ? (mine.some((a) => a.title === real!.title) ? 'you' : partner?.display_name) : rings.find((x) => x.id === kidsId)?.label) : undefined;
    const doing = real?.title ?? nowBit(seen)?.title;
    if (off) return say([{ text: toTime(mod(Math.round(view), day_)), size: 30, tone: 'gold', heading: true }, { text: who ? `${who}: ${doing ?? 'free'}` : doing ?? 'Free', size: 17, tone }, { text: 'Back to now', size: 12.5 }]);
    if (morning.waiting && own_) return say([{ text: toTime(now), size: 30, tone: 'ink', heading: true }, { text: 'Start my day', size: 17, tone: 'gold', heading: true }]);
    if (first && own_) return <><Left timer={first} size={room > 75 ? 34 : 27} color={tones.line} />{say([{ text: first.label ? timerName(first) : activity?.title ?? 'Timer', size: 15, tone: 'ink' }, { text: first.ends === null ? 'Paused' : activity ? 'Tap when done' : 'Tap to pause', size: 12.5 }])}</>;
    const soon = after(bits, [seen], now);
    const when = soon && (dayOf(soon.from) ? `${dayLabel(addDays(today_, dayOf(soon.from)))} ` : '') + toTime(inDay(soon.from));
    // What they are doing, or else what is next.
    const top: Line = { text: `${who ? `${who}, ` : ''}${doing ? `now${along ? `, with ${along}` : ''}` : soon ? 'next' : 'now'}`.replace(/^./, (c) => c.toUpperCase()), size: 13 };
    /** On one line if it can be, and else on two. */
    const named = (text: string): Line & { long: boolean } => { const fits = (room * 1.85 - 16) / (text.length * 0.53); return { text, size: Math.max(14, Math.min(room > 75 ? 30 : 25, fits)), tone, heading: true, long: fits < 14 }; };
    if (!doing) return say([top, named(soon?.title ?? 'Free'), { text: soon ? `${when}${soon.from - now < 180 ? `, in ${howLong(soon.from - now)}` : ''}` : own_ ? 'Tap for a timer' : 'Nothing planned', size: 14.5, tone: 'gold' }]);
    // A very small phone only has room for what it is.
    if (room < 46) return say([top, named(doing)]);
    const rest = [
      ...(own_ && (activity || startable) ? [{ text: activity ? 'Tap when done' : '▷ Start', size: 15, tone: 'gold' as const }] : []),
      // Two lines leave no room for what comes after it, which is first in the list anyway.
      ...(soon && !(named(doing).long && room <= 75) ? [{ text: `${when} ${soon.title}`, size: 13 }] : []),
    ];
    return real ? <>{say([top, named(doing)])}<Lasting activity={real} tones={tones} />{say(rest)}</> : say([top, named(doing), ...rest]);
  };
  const names = (ids: string[]) => ids.map((id) => all.find((r) => r.id === id)?.label ?? '');
  const title = lens ? lens.title : month ? monthLabel(month) : fromDay(shownDay).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: shownDay.slice(0, 7) === today_.slice(0, 7) ? 'long' : 'short' });
  const pill = lens || off || month ? 'Today' : rings.length === 1 ? '' : front.length === rings.length ? (rings.length === 3 || (rings.length === 2 && !partner) ? 'Household' : `You & ${partner?.display_name}`) : front.length === 1 ? (front[0] === 'me' ? 'Just you' : `Just ${names(front)[0]}`) : [...front].reverse().map((id) => (id === 'me' ? 'You' : names([id])[0])).join(' & ');
  const pillPress = () => { tick(); stopAdding(); if (lens) { setLens(null); setPart(null); } else if (month) setMonth(null); else if (off) glide(null); else setGroups(front.length === rings.length ? only(['me'], order) : only(order, order)); };
  const choose = (id: LensId) => { tick(); halt(); stopAdding(); setMonth(null); setPart(null); if (lens && lensId === id) return setLens(null); if (!moneyOpen && id === 'money') return setOpen({ is: 'pin', lens: id }); setLens(id); };

  // Under the clock --------------------------------------------------------------------
  const offer = here.anytime.concat(here.later).filter((l) => l.kind !== 'routine' && (!l.person || l.person === me.id)).slice(0, 3);
  const firstAll = [days[0].allDay, days[1].allDay];
  const named = firstAll.flatMap((d, i) => (d.length ? [base + i] : []));
  const rows = lens ? [] : rowsOf(bits, front, now, withMe && base <= 0 ? offer.map(({ id, title: t }) => ({ id, title: t })) : [], base, named);
  const fit = (row: Extract<Row, { is: 'free' }>) => {
    const from = Math.ceil(row.at / 5) * 5;
    const day = addDays(today_, dayOf(from));
    const item = row.fits!;
    void act(() => saveMark(relationshipId, { day, item_id: item.id, at: toTime(inDay(from)), minutes: null, state: null })).then((ok) => { if (ok) { success(); setSaid({ text: `${item.title}: ${toTime(inDay(from))}`, undo: () => saveMark(relationshipId, { day, item_id: item.id, at: null, minutes: null, state: null }) }); } });
  };
  const hug = () => void act(() => suggest(relationshipId, { title: 'A hug for you', note: '', asks: false, day: null, starts: null })).then((ok) => { if (ok) { success(); setSaid({ text: `${partner!.display_name} gets a hug.` }); } });
  const help = () => void act(() => suggest(relationshipId, { title: 'I could use a hand today', note: '', asks: true, day: today_, starts: null })).then((ok) => { if (ok) { success(); setSaid({ text: `${partner!.display_name} sees that you could use a hand.` }); } });
  const chip = (label: string, onPress: () => void, name = label, gold = false) => <Chip key={label} label={label} name={name} gold={gold} tones={tones} onPress={onPress} />;
  const bar = lens ? lens.figures.map((f) => (
    <Press key={f.label} accessibilityRole="button" accessibilityLabel={`${f.label}: ${f.value}`} accessibilityState={{ selected: front.length === 1 && front[0] === f.ring }} onPress={() => { tick(); if (f.press) return f.press(); setPart(null); setGroups(front.length === 1 && front[0] === f.ring ? only(order, order) : only([f.ring!], order)); }}
      style={[styles.figure, { borderColor: front.length === 1 && front[0] === f.ring ? tones.line : 'transparent' }]}>
      <T size={12.5} color={f.ring ? tones[all.find((r) => r.id === f.ring)!.tone].word : tones.line} allowFontScaling={false} numberOfLines={1}>{f.label}</T>
      <T strong size={17} color={tones.ink} allowFontScaling={false} style={{ lineHeight: 21 }}>{f.value}</T>
    </Press>
  )) : seen === 'partner' ? [chip('Note', () => setOpen({ is: 'note' }), `A note for ${partner?.display_name}`), chip('Hug', hug, `Send ${partner?.display_name} a hug`), chip('Talk', () => setOpen({ is: 'talk' }), 'Ask for a time to talk'), chip('Date', () => setOpen({ is: 'date' }), 'Suggest something'), chip('Ask for help', help)]
    : seen === kidsId ? [...(waitingKids ? [chip('Waiting for you', () => openSpace('kids'), 'Waiting for you', true)] : []), chip('Points and jobs', () => openSpace('kids')), chip('Their screen', () => router.push('/kids'))]
      : [
          ...(left.items.length ? [chip(`Yesterday, ${left.items.length} open`, () => setOpen({ is: 'left' }), 'What is still open from yesterday', true)] : []),
          ...(waitingKids ? [chip(rings[0].label === 'Kids' ? 'The kids ask' : `${rings[0].label} asks`, () => openSpace('kids'), 'What the kids are waiting for', true)] : []),
          <Say key="timer" text="Timer" tones={tones} />,
          ...beside.filter((t) => t !== first).map((t) => <Running key={t.id} timer={t} tones={tones} onPress={() => { tick(); setOpen({ is: 'timer', id: t.id }); }} />),
          ...[5, 10, 20].map((m) => chip(String(m), () => quick(m), `${m} minute timer`)),
          ...(first && first.label !== activity?.title ? [chip('···', () => setOpen({ is: 'timer', id: first.id }), 'Change the timer')] : []),
        ];

  const calendar = useCalendar((month ?? shownDay).slice(0, 4));
  const pending = calendar.events.isPending;
  const on = useMemo(() => {
    const [from, to] = month ? [`${month}-01`, `${month}-31`] : [addDays(shownDay, -7), addDays(shownDay, 7)];
    const list = calendar.between(from, to).filter((e) => e.source.kind !== 'money' && (!e.person || (e.person === me.id ? front.includes('me') : front.includes('partner'))));
    return (d: string) => list.filter((e) => e.from <= d && e.to >= d);
  }, [month, shownDay, inFront_, pending, bits]); // eslint-disable-line react-hooks/exhaustive-deps -- what else it uses is made anew each time, and changes with these
  const colorOf = (e: Entry) => (!e.person ? tones.line : tones[e.person === me.id ? 'me' : 'partner'].word);

  const inner = size.height - insets.top - insets.bottom;
  // The clock keeps its size while someone types: then the rest makes room.
  const stageHeight = Math.max(250, Math.min(Math.min(140, size.width * 0.355) * 2 + 84, inner - 46 - 54 - 48 - 56 - 54 - 136));
  const [spotToday, spotSpaces, spotAccount, spotFlow, spotNote] = [useSpot('today'), useSpot('spaces'), useSpot('account'), useSpot('flow'), useSpot('note')];
  const addingTone = adding ? toneOf2(all, adding.ring) : 'gold';
  return (
    <KeyboardAvoidingView testID="together" behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: tones.page }}>
      <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: typing ? 0 : insets.bottom }} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width !== size.width || height > size.height) setSize({ width, height }); }}>
        {size.width ? (
          <View style={{ flex: 1, overflow: 'hidden' }}>
            <View style={styles.head}>
              <Press accessibilityRole="button" accessibilityLabel={lens ? `${lens.title}. Back to the clock` : month ? `${title}. Back to the clock` : `${title}. Open the month`} onPress={() => { tick(); if (lens) { setLens(null); setPart(null); } else setMonth(month ? null : shownDay.slice(0, 7)); }} style={{ flexShrink: 1, minHeight: 44, justifyContent: 'center' }}>
                <T kind="heading" size={size.width < 375 ? 19 : 21} color={tones.ink} numberOfLines={1} allowFontScaling={false} style={{ paddingRight: 8 }}>{title}</T>
              </Press>
              {month && !lens ? <View style={{ flexDirection: 'row' }}>{([-1, 1] as const).map((by) => <Press key={by} accessibilityRole="button" accessibilityLabel={by < 0 ? 'Previous month' : 'Next month'} onPress={() => { tick(); setMonth(addMonths(month, by)); }} style={styles.arrow}><Icon name={by < 0 ? 'chevron-left' : 'chevron-right'} size={21} color={tones.ink} /></Press>)}</View> : null}
              <View style={{ flex: 1 }} />
              {pill ? <Chip label={pill} name={pill === 'Today' ? 'Back to today' : `On the clock: ${pill}. Change that`} tones={tones} gold={pill === 'Today'} onPress={pillPress} /> : null}
              <View ref={spotAccount} collapsable={false}><Press accessibilityRole="button" accessibilityLabel="Settings" hitSlop={6} onPress={() => router.push('/account')}><Avatar id={me.id} size={32} ring={tones.line} /></Press></View>
            </View>
            {month && !lens ? <Month month={month} day={shownDay} on={on} colorOf={colorOf} tones={tones} onDay={toDayOf} height={inner - 46 - 56 - 54} /> : (
              <>
                {lens || typing ? null : <Week day={shownDay} on={on} colorOf={colorOf} tones={tones} onDay={toDayOf} />}
                <View ref={spotToday} collapsable={false} style={{ marginTop: lens && !typing ? 24 : 0 }}>
                  <Stage width={size.width} height={stageHeight} rings={rings === all ? rings.map((r) => ({ ...r, note: nowBit(r.id)?.title ?? 'Free' })) : all} groups={groups} seen={lens ? undefined : seen} onSee={lens ? undefined : (ring) => { tick(); stopAdding(); setPicked(ring); }} marks={marks} free={free} says={saysOf(lens, toTime(mod(Math.round(view), day_)), bits, front, all, view)}
                    face={!lens ? { is: 'clock', hour: Math.floor(mod(adding?.at ?? moving?.at ?? view, 720) / 60), close: Boolean(adding || moving) } : lens.loose || (front.length === 1 && things.some((t) => t.share !== undefined)) ? { is: 'none' } : { is: 'parts', count: lens.parts, on: part ?? lens.on, label: lens.label }}
                    hand={!lens ? angleOf(view) : lens.loose || (front.length === 1 && things.some((t) => t.share !== undefined)) ? null : middleOf(part ?? lens.on, lens.parts)} now={!lens && off && Math.abs(view - now) < 700 ? angleOf(now) : null}
                    adding={adding && { ring: adding.ring, at: lens ? middleOf(adding.at, lens.parts) : angleOf(adding.at) }} timer={drawn !== null ? drawn * 6 : undefined} middle={middle}
                    onTurn={lens?.loose ? undefined : turnBy} onRing={startAdding} onMark={press} onMove={move} onAdding={slideAdding} onMiddle={middlePress} onGroups={setGroups}
                    onMinutes={lens ? undefined : (minutes, done) => { if (!done) return setDrawn(minutes); setDrawn(null); if (minutes) quick(minutes); }}
                    onStep={(by) => (lens ? !lens.loose && setPart(mod((part ?? lens.on) + by, lens.parts)) : glide(Math.round(view / 30) * 30 + by * 30))} />
                </View>
                {typing ? null : (
                  <>
                    <View style={{ height: 48, justifyContent: 'center' }}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.bar}>{bar}</ScrollView>
                    </View>
                    {lens ? null : <View style={styles.above}><SilentLine />{silent ? null : <><UpdateCard /><SeriousBanner /></>}<PartnerTag /></View>}
                    {lens ? <ThingList key={lensId} things={things.filter((t) => front.includes(t.ring))} lens={lens} tones={tones} />
                      : <Road key={base} day={base} rows={rows.filter((x) => x.is !== 'day' && dayOf(x.at) === base)} now={now} tones={tones} rings={rings} allDay={firstAll[0]} who={front}
                        onBit={openBit} onTick={(b) => { tick(); void ticks[dayOf(b.from) - base]?.(b.slot!); }} onFit={fit} onFree={(time) => { setAdding({ ring: seen, at: Math.ceil(time / 5) * 5 }); glide(time); input.current?.focus(); }}
                        onNext={() => { tick(); glide(base === -1 ? null : (base + 1) * day_ + 9 * 60); }} />}
                  </>
                )}
              </>
            )}
          </View>
        ) : null}
        {said ? (
          <View style={[styles.said, { borderColor: tones.line, backgroundColor: tones.page }]} accessibilityLiveRegion="polite" testID="said">
            <T size={15} color={tones.ink} style={{ flex: 1 }} numberOfLines={2}>{said.text}</T>
            {said.undo ? <Press accessibilityRole="button" accessibilityLabel="Undo" hitSlop={10} disabled={busy} onPress={() => void undo()}><T strong size={15} color={tones.line}>Undo</T></Press> : null}
          </View>
        ) : null}
        {typing ? null : (
          <View ref={spotSpaces} collapsable={false} testID="lenses" style={styles.lenses}>
            {row.filter(({ id }) => (id === 'business' ? settings.business : id === 'us' ? partner : id === 'notes' ? !partner : id === 'games' || (isLens(id) && lenses[id]))).map(({ id, label, icon }) => (
              <Way key={id} label={label} on={lensId === id && Boolean(lens)} dot={id === 'games' && turn} tones={tones} onPress={() => { if (isLens(id)) return choose(id); tick(); stopAdding(); openSpace(id); }} draw={(c) => (id === 'games' ? <Controller size={23} color={c} /> : <Icon name={icon} size={20} color={c} />)} />
            ))}
            <MorePanel>{(onPress) => <Way label="More" tones={tones} onPress={onPress} draw={(c) => <Icon name="more-horizontal" size={20} color={c} />} />}</MorePanel>
          </View>
        )}
        <View ref={spotNote} collapsable={false} style={[styles.ask, { borderColor: adding ? tones[addingTone].word : tones.faint }]}>
          <View ref={spotFlow} collapsable={false}><Press accessibilityRole="button" accessibilityLabel={adding ? 'Don’t add anything' : settings.style.flow?.off ? 'Add anything' : 'Talk to Flow'} hitSlop={8} onPress={() => { tick(); if (adding) stopAdding(); else if (settings.style.flow?.off) input.current?.focus(); else setOpen({ is: 'flow', begin: '' }); }} style={{ width: 34, height: 44, alignItems: 'center', justifyContent: 'center' }}>{adding ? <Icon name="x" size={20} color={tones.muted} /> : settings.style.flow?.off ? <Icon name="plus" size={20} color={tones.line} /> : <Octopus size={27} color={tones.line} eyes={tones.page} />}</Press></View>
          <TextInput ref={input} value={text} onChangeText={setText} maxLength={2000} returnKeyType="done" submitBehavior="submit" onSubmitEditing={() => void send()} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
            accessibilityLabel={adding ? 'What is it?' : 'Ask or add anything'} placeholder={adding ? (lens ? `${lens.loose ? '' : `${lens.name(adding.at)}. `}${lens.add!.hint(adding.ring)}` : `What is it, at ${toTime(inDay(adding.at))}?`) : 'Ask or add anything'} placeholderTextColor={tones.muted}
            style={{ flex: 1, minWidth: 0, height: 44, color: tones.ink, fontFamily: lettering.body, fontSize: 16 * lettering.bodyScale, paddingVertical: 0 }} />
          {text.trim() ? <Press accessibilityRole="button" accessibilityLabel={adding ? 'Add it' : 'Send'} disabled={saving} hitSlop={8} onPress={() => void send()} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="arrow-up-circle" size={25} color={tones.line} /></Press> : null}
        </View>
      </View>
      {open?.is === 'bit' ? <BitSheet bit={open.bit} day={addDays(today_, dayOf(open.bit.from))} all={dayOf(open.bit.from) === 0 ? here : days[dayOf(open.bit.from) - base] ?? days[0]} onClose={close} />
        : open?.is === 'slot' ? <SlotSheet slot={open.bit.slot!} day={addDays(today_, dayOf(open.bit.from))} all={days[dayOf(open.bit.from) - base] ?? days[0]} onClose={close} />
          : open?.is === 'idea' ? <SuggestionSheet suggestion={open.of} onClose={close} />
            : open?.is === 'note' ? <SuggestSheet start="note" onClose={close} />
              : open?.is === 'date' ? <SuggestSheet onClose={close} />
                : open?.is === 'talk' ? <AskTalkSheet onClose={close} />
                  : open?.is === 'left' ? <LeftSheet of={left} onClose={close} />
                    : open?.is === 'timer' ? <OneTimer id={open.id} onClose={close} />
                      : open?.is === 'pin' ? <AskPin title="Money" onPin={async (pin) => { await unlockMoney(pin); setLens(open.lens); close(); }} onClose={close} />
                        : open?.is === 'flow' ? <FlowChat path={lens && lensId === 'money' ? `/${lensId}` : '/home'} begin={open.begin || undefined} onClose={close} /> : null}
    </KeyboardAvoidingView>
  );
}

const toneOf = (id: string): Tone => (id === 'me' || id === 'partner' ? id : 'kids');
const toneOf2 = (all: Ring[], id: string): Tone => all.find((r) => r.id === id)?.tone ?? 'gold';
/** What can be slid to another time: everything but appointments that come back, or that aren't theirs. */
const movable = (b: Bit, day: Day | undefined) => { if (!b.slot || b.done || !day) return false; if (b.slot.kind !== 'event' && b.slot.kind !== 'work') return true; const e = day.entries.get(b.slot.id); return b.slot.kind === 'event' && Boolean(e?.ends && !e.ends.repeats); };
/** Another time on the same day, whatever it is. */
async function saveTime(b: Bit, day: Day, date: string, minute: number, mine: string, shared: string) {
  const slot = b.slot!;
  if (slot.kind === 'want') return answerWant(slot.id, 'yes', toTime(minute));
  if (slot.kind !== 'event') { const was = day.marks.find((m) => m.item_id === slot.id); return saveMark(shared, { day: date, item_id: slot.id, at: toTime(minute), minutes: was?.minutes ?? null, state: null }); }
  const source = day.entries.get(slot.id)!.entry.source;
  if (source.kind !== 'event') return;
  const { id, title, description, event_date, tag_id, assigned_to, end_date, repeats, repeats_until, end_time, start_time, place, voice_path } = source.event;
  const length = end_time && start_time ? Number(end_time.slice(0, 2)) * 60 + Number(end_time.slice(3, 5)) - Number(start_time.slice(0, 2)) * 60 - Number(start_time.slice(3, 5)) : 0;
  return saveEvent(source.event.relationship_id ?? mine, { id, title, description, event_date, tag_id, assigned_to, end_date, repeats, repeats_until, place, voice_path, start_time: toTime(minute), end_time: end_time ? toTime(Math.min(1439, minute + length)) : null });
}
function saysOf(lens: Lens | null, time: string, bits: Bit[], front: string[], rings: Ring[], view: number) {
  if (lens) return `${lens.title}. ${lens.figures.map((f) => `${f.label}: ${f.value}`).join(', ')}`;
  return `${time}. ${front.map((id) => `${rings.find((r) => r.id === id)?.label}: ${at(bits, id, view)?.title ?? 'free'}`).join(', ')}`;
}

/** Handwriting leans out of its own box, and would be cut off at the end. */
const lean = { paddingHorizontal: 7 };
function Lines({ lines, room, tones }: { lines: Line[]; room: number; tones: Tones }) {
  // On a small phone the middle is small too.
  const fit = Math.min(1, room / 60);
  return <>{lines.map((given) => ({ ...given, size: Math.max(Math.min(given.size, 10.5), given.size * fit) })).map((l, i) => (
    <T key={i} kind={l.heading ? 'heading' : 'body'} accessibilityRole="none" size={Math.min(l.size, room * 0.5, l.heading && !l.text.includes(' ') ? (room * 1.85 - 16) / (l.text.length * 0.52) : l.size)} color={!l.tone ? tones.muted : l.tone === 'ink' ? tones.ink : tones[l.tone].word} numberOfLines={l.heading && l.text.includes(' ') ? 2 : 1} adjustsFontSizeToFit={l.size > 24} allowFontScaling={false}
      style={{ textAlign: 'center', ...(l.heading && lean), maxWidth: room * (!l.heading && lines.length > 2 && (i === 0 || i === lines.length - 1) ? 1.6 : 1.85), ...(l.size > 20 ? null : { lineHeight: Math.ceil(l.size * 1.28) }) }}>{l.text}</T>
  ))}</>;
}
function Left({ timer, size, color }: { timer: Timer; size: number; color: string }) {
  const ms = timeLeft(timer, useNow(true));
  return <T kind="heading" accessibilityRole="timer" size={size} color={color} allowFontScaling={false} style={lean}>{ms ? countdown(ms) : 'Done!'}</T>;
}
/** How long it has been going on. It only counts up, and never rings. */
function Lasting({ activity, tones }: { activity: Activity; tones: Tones }) {
  return <T size={15} color={tones.ink} allowFontScaling={false} style={{ textAlign: 'center', lineHeight: 20 }}>{goingOn(activity, useNow(false))}</T>;
}
const Say = ({ text, tones }: { text: string; tones: Tones }) => <T size={14} color={tones.muted} allowFontScaling={false}>{text}</T>;
function Chip({ label, name = label, onPress, gold, tones }: { label: string; name?: string; onPress: () => void; gold?: boolean; tones: Tones }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={name} hitSlop={5} onPress={onPress} style={[styles.chip, { borderColor: gold ? tones.line : tones.faint }]}>
      <T strong size={14.5} color={gold ? tones.line : tones.ink} allowFontScaling={false} numberOfLines={1}>{label}</T>
    </Press>
  );
}
function Running({ timer, tones, onPress }: { timer: Timer; tones: Tones; onPress: () => void }) {
  const ms = timeLeft(timer, useNow(true));
  return <Chip gold tones={tones} onPress={onPress} name={`${timerName(timer)}, ${ms ? `${countdown(ms)} left` : 'done'}`} label={`${timer.label ? `${timer.label} ` : ''}${ms ? countdown(ms) : 'done'}`} />;
}
function Way({ label, draw, on, dot, tones, onPress }: { label: string; draw: (color: string) => ReactNode; on?: boolean; dot?: boolean; tones: Tones; onPress: () => void }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={dot ? `${label}: it’s your turn` : on ? `${label}. Back to the clock` : label} accessibilityState={{ selected: on }} onPress={onPress} style={{ flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', gap: 1 }}>
      <View style={{ height: 25, justifyContent: 'center' }}>{draw(on ? tones.line : tones.muted)}</View>
      <T size={12} strong={on} color={on ? tones.line : tones.muted} allowFontScaling={false} numberOfLines={1}>{label}</T>
      {dot ? <View style={{ position: 'absolute', top: 5, right: '28%', width: 8, height: 8, borderRadius: 4, backgroundColor: tones.line }} /> : null}
    </Press>
  );
}

const stop = { bit: 116, free: 104, now: 46 };
/** The day as a short road that is walked sideways. It stays where it is until someone moves it, so that it can be read. */
function Road({ day, rows, now, tones, rings, allDay, who, onBit, onTick, onFit, onFree, onNext }: {
  day: number; rows: Row[]; now: number; tones: Tones; rings: Ring[]; allDay: Day['allDay']; who: string[];
  onBit: (b: Bit) => void; onTick: (b: Bit) => void; onFit: (row: Extract<Row, { is: 'free' }>) => void; onFree: (time: number) => void; onNext: () => void;
}) {
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  // It opens at now, with the last thing before it. The rest of the day so far is to the left.
  const first = rows.findIndex((r) => r.is === 'now');
  const width = (r: Row) => (r.is === 'bit' ? stop.bit : r.is === 'free' ? stop.free : stop.now);
  const start = (allDay.length ? stop.bit : 0) + (day === 0 ? Math.max(0, rows.slice(0, Math.max(0, first)).reduce((sum, r) => sum + width(r), 0) - stop.bit) : 0);
  const [long, setLong] = useState(0);
  /** Somebody moved it: from then on it stays. */
  const moved = useHeld(false);
  useEffect(() => { if (!moved.get()) list.current?.scrollTo({ x: start, animated: false }); }, [start, long, moved]);
  const name = (id: string) => (id === 'me' ? 'you' : rings.find((r) => r.id === id)?.label ?? '');
  const whose = (b: Bit) => {
    const ids = b.rings.filter((r) => rings.some((x) => x.id === r));
    if (rings.length === 1) return '';
    if (b.slot && !b.slot.person && ['task', 'routine'].includes(b.slot.kind) && ids.length === 2 && !b.slot.forKids) return 'either of you';
    if (ids.length === 3 || (ids.length > 1 && ids.length === rings.length)) return 'all of you';
    return ids.length === 1 ? (ids[0] === 'me' ? '' : name(ids[0])) : [...ids].reverse().map(name).join(' and ');
  };
  const free = who.length > 2 ? 'All free' : who.length === 2 ? 'Both free' : 'Free';
  const color = (b: Bit) => (b.rings.filter((r) => rings.some((x) => x.id === r)).length > 1 ? tones.line : tones[toneOf(b.rings[0])].word);
  const way = (c: string, wide = 2) => <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 41 - wide / 2, height: wide, backgroundColor: c }} />;
  return (
    <ScrollView ref={list} testID="list" horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.m, alignItems: 'center', minWidth: '100%' }}
      onContentSizeChange={setLong} onScrollBeginDrag={() => moved.set(true)}>
      {allDay.length ? (
        <Press accessibilityRole="button" accessibilityLabel={`All day: ${allDay.map((e) => e.title).join(', ')}`} onPress={() => allDay[0].open()} style={[styles.stop, { width: stop.bit }]}>
          <T size={14} color={tones.line} allowFontScaling={false} style={styles.when}>All day</T>
          <View style={styles.node}><View style={[styles.point, { backgroundColor: tones.line, borderColor: tones.line }]} /></View>
          <T strong size={15.5} color={tones.ink} numberOfLines={2} allowFontScaling={false} style={styles.what}>{allDay.map((e) => e.title).join(', ')}</T>
        </Press>
      ) : null}
      {rows.map((r) => {
        if (r.is === 'now') return (
          <View key={r.key} style={[styles.stop, { width: stop.now }]}>{way(tones.faint)}<T strong size={14} color={tones.line} allowFontScaling={false} style={styles.when}>Now</T><View style={styles.node}><View style={{ width: 3, height: 26, borderRadius: 2, backgroundColor: tones.line }} /></View></View>
        );
        if (r.is === 'free') return (
          <View key={r.key} style={[styles.stop, { width: stop.free }]}>
            {way(tones.line, 3)}
            <Press accessibilityRole="button" accessibilityLabel={`${free} for ${howLong(r.until - r.at)} at ${toTime(inDay(Math.floor(r.at)))}. Add something`} onPress={() => { tick(); onFree(r.at); }} style={{ alignItems: 'center', alignSelf: 'stretch' }}>
              <T size={14} color={tones.line} allowFontScaling={false} style={styles.when}>{free}</T>
              <View style={styles.node}><View style={[styles.circle, { borderColor: tones.line, backgroundColor: tones.page }]}><Icon name="plus" size={13} color={tones.line} /></View></View>
              <T size={15} color={tones.line} allowFontScaling={false} style={styles.what}>{howLong(r.until - r.at)}</T>
            </Press>
            {r.fits ? <Press accessibilityRole="button" accessibilityLabel={`Do it then: ${r.fits.title}`} hitSlop={6} onPress={() => { tick(); onFit(r); }} style={{ minHeight: 30, justifyContent: 'center', maxWidth: stop.free - 6 }}><T size={13.5} color={tones.ink} numberOfLines={1} allowFontScaling={false}>{`${r.fits.title}?`}</T></Press> : null}
          </View>
        );
        if (r.is !== 'bit') return null;
        const b = r.bit;
        const ticks = b.slot && !['event', 'work', 'want'].includes(b.slot.kind);
        const over = b.done || b.to <= now;
        const sub = b.asks ? 'suits you both?' : whose(b);
        return (
          <View key={r.key} testID={`row-${b.title}`} style={[styles.stop, { width: stop.bit }]}>
            {way(tones.faint)}
            <Press accessibilityRole="button" accessibilityLabel={`${b.title}, ${toTime(inDay(b.from))}${sub ? `, ${sub}` : ''}`} onPress={() => onBit(b)} style={{ alignItems: 'center', alignSelf: 'stretch', opacity: over ? 0.6 : 1 }}>
              <T size={14} color={!over && b.from <= now ? tones.line : tones.muted} allowFontScaling={false} style={styles.when}>{toTime(inDay(b.from))}</T>
              <View style={styles.node}>{ticks ? null : <View style={[styles.point, { borderColor: color(b), backgroundColor: b.asks ? tones.page : color(b) }]} />}</View>
              <T strong size={15.5} color={tones.ink} numberOfLines={2} allowFontScaling={false} style={[styles.what, b.done && { textDecorationLine: 'line-through' }]}>{b.title}</T>
              {sub ? <T size={13} color={tones.muted} numberOfLines={1} allowFontScaling={false} style={{ lineHeight: 17 }}>{sub}</T> : null}
            </Press>
            {ticks ? <Press accessibilityRole="checkbox" accessibilityLabel={`Tick off ${b.title}`} accessibilityState={{ checked: Boolean(b.done) }} aria-checked={Boolean(b.done)} onPress={() => onTick(b)} style={styles.tickAt}><View style={[styles.circle, { borderColor: color(b), backgroundColor: b.done ? color(b) : tones.page }]}>{b.done ? <Icon name="check" size={14} color={tones.page} /> : null}</View></Press> : null}
          </View>
        );
      })}
      {rows.some((r) => r.is === 'bit') || allDay.length ? null : <Press accessibilityRole="button" accessibilityLabel="Add your daily routine" onPress={() => router.push('/routine')} style={{ width: 190, paddingHorizontal: 12 }}><T size={14} color={tones.muted}>Nothing with a time yet. <T size={14} color={tones.line}>Set up your daily routine</T></T></Press>}
      <Press accessibilityRole="button" accessibilityLabel={`Go to ${dayLabel(addDays(today(), day + 1))}`} onPress={onNext} style={[styles.stop, { width: stop.bit }]}>
        {way(tones.faint)}
        <T size={14} color={tones.muted} allowFontScaling={false} style={styles.when}> </T>
        <View style={styles.node}><View style={[styles.circle, { borderColor: tones.muted, backgroundColor: tones.page }]}><Icon name="chevron-right" size={14} color={tones.ink} /></View></View>
        <T size={15.5} color={tones.ink} allowFontScaling={false} numberOfLines={1} style={styles.what}>{dayLabel(addDays(today(), day + 1))}</T>
      </Press>
    </ScrollView>
  );
}

function ThingList({ things, lens, tones }: { things: Thing[]; lens: Lens; tones: Tones }) {
  // What has a day comes first, in its order. The rest is for whenever.
  const list = [...things.filter((t) => t.when).sort((a, b) => a.part - b.part), ...things.filter((t) => !t.when)];
  const days = list.some((t) => t.when);
  return (
    <ScrollView testID="list" style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.l, paddingTop: 2, paddingBottom: 20 }}>
      {list.map((t) => {
        const color = tones[toneOf2(lens.rings, t.ring)].word;
        return (
          <View key={t.id} testID={`row-${t.title}`} style={[styles.row, { minHeight: 48 }]}>
            {t.check ? <Press accessibilityRole="checkbox" accessibilityLabel={t.checkName} accessibilityState={{ checked: false }} aria-checked={false} onPress={() => { success(); t.check!(); }} style={styles.tick}><View style={[styles.circle, { borderColor: color }]} /></Press> : <View style={styles.tick}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }} /></View>}
            {days ? <T size={14} color={tones.muted} allowFontScaling={false} style={styles.time}>{t.when}</T> : null}
            <Press accessibilityRole="button" accessibilityLabel={`${t.title}, ${t.sub}`} onPress={() => { tick(); t.press(); }} style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}>
              <T strong size={16} color={tones.ink} numberOfLines={1} allowFontScaling={false} style={{ lineHeight: 21 }}>{t.title}</T>
              <T size={13} color={tones.muted} numberOfLines={t.share === undefined ? 1 : 3} allowFontScaling={false} style={{ lineHeight: 17 }}>{t.sub}</T>
            </Press>
          </View>
        );
      })}
      {list.length ? null : <T size={15} color={tones.muted} style={{ paddingTop: 8 }}>{lens.empty}</T>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  head: { height: 46, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: space.l },
  arrow: { width: 38, height: 44, alignItems: 'center', justifyContent: 'center' },
  bar: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: space.l },
  chip: { minHeight: 34, paddingHorizontal: 13, borderRadius: 17, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
  stop: { height: 136, alignItems: 'center' },
  when: { height: 22, lineHeight: 20 },
  node: { height: 38, justifyContent: 'center', alignItems: 'center' },
  point: { width: 13, height: 13, borderRadius: 7, borderWidth: 2 },
  what: { textAlign: 'center', lineHeight: 20, paddingHorizontal: 5 },
  tickAt: { position: 'absolute', top: 18, width: 48, height: 46, alignItems: 'center', justifyContent: 'center' },
  figure: { minWidth: 70, paddingHorizontal: 8, alignItems: 'center', borderBottomWidth: 1.5, paddingVertical: 2 },
  above: { paddingHorizontal: space.l, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  time: { width: 46 },
  tick: { width: 38, height: 44, marginLeft: -4, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 21, height: 21, borderRadius: 11, borderWidth: 1.6, alignItems: 'center', justifyContent: 'center' },
  lenses: { flexDirection: 'row', height: 56, alignItems: 'center', paddingHorizontal: 6 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 46, marginHorizontal: space.l, marginBottom: 8, paddingHorizontal: 8, borderRadius: 23, borderWidth: 1.2 },
  said: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: space.l, marginBottom: 6, minHeight: 44, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1.2 },
});
