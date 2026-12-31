import { usePathname } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sheet, TimeField } from '@/components/forms';
import { useColors } from '@/components/look';
import { usePremium } from '@/components/premium';
import { Press } from '@/components/motion';
import { LongCell, stone, useSize } from '@/components/organic';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { useCouple, useMine } from '@/features/account/session';
import { useBusinessCalendar } from '@/features/business/use-calendar';
import { onDay } from '@/features/calendar/entries';
import { useCalendar } from '@/features/calendar/use-calendar';
import { useWays } from '@/features/calendar/use-way';
import { inWords } from '@/features/calendar/way';
import { useSilent } from '@/features/reminders/store';
import { useRings } from '@/features/clock/store';
import { useSaveDay, useToday } from '@/features/energy/api';
import { levels, type Level } from '@/features/energy/plan';
import { FlowChat } from '@/features/flow/chat';
import { Octopus } from '@/features/flow/octopus';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { Morning, RoutineItem } from '@/lib/types';
import { space } from '@/theme';
import { saveMark, useMarks, useRoutine } from './api';
import { about, firstUp, fromNow, maybeDone, sleptIn, upAsUsual, upChoices } from './morning';
import { lengthOf, toMinute, toTime } from './plan';
import { quickStart, type Quick } from './quick';
import { askLater, callFlow, checkLater, useCalled, useMorning, useSaveMorning } from './use-morning';

const point = 62;
const answers: { value: NonNullable<Morning['felt']>; label: string }[] = [{ value: 'good', label: 'Yes, I needed it' }, { value: 'tired', label: 'A bit tired' }, { value: 'poorly', label: 'Not so well' }];
const feltBy: Record<Level, NonNullable<Morning['felt']>> = { 1: 'poorly', 2: 'tired', 3: 'good', 4: 'good' };

/** The first time someone opens the app in the morning, Flow comes and asks whether the day starts. */
export function GoodMorning() {
  const colors = useColors();
  const accent = useAccent();
  const [size, measure] = useSize();
  const insets = useSafeAreaInsets();
  const { me, settings } = useCouple();
  const { waiting, started, usual, minute } = useMorning();
  const { called, quiet } = useCalled();
  const silent = useSilent();
  const save = useSaveMorning();
  const saveDay = useSaveDay();
  const energy = useToday();
  const routine = useRoutine().data ?? [];
  const marks = useMarks(today()).data ?? [];
  const ringing = useRings().length > 0;
  const path = usePathname();
  const locked = usePremium().flow;
  // Only when someone opens the app, not in the middle of something.
  const [fresh, setFresh] = useState(true);
  const [step, setStep] = useState<'since' | 'already' | 'quick' | 'fits' | 'feel' | 'slow' | 'talk' | null>(null);
  /** A time that isn't one of the choices. */
  const [since, setSince] = useState<string | null>(null);
  /** What someone who has been up for a while may have done, what they ticked of that, and whether there is more to ask. */
  const [already, setAlready] = useState<{ items: RoutineItem[]; did: string[]; more: boolean }>({ items: [], did: [], more: false });
  /** The short version of the morning, when there is an appointment soon. */
  const [quick, setQuick] = useState<(Quick & { /** Where it is, what the way takes, and what it was worked out from. */ place: string; way: number | null; did: string[]; more: boolean; /** They asked how far it is. */ asked: boolean }) | null>(null);
  /** Looking how far it is. */
  const [looking, setLooking] = useState(false);
  const [patient, setPatient] = useState(true);
  const calendar = useCalendar(today().slice(0, 4), true);
  const work = useBusinessCalendar();
  const { relationshipId } = useMine();
  const { act, busy } = useAction();
  useEffect(() => {
    const listener = AppState.addEventListener('change', (s) => { if (s === 'active') { setFresh(true); void checkLater(); } });
    return () => listener.remove();
  }, []);
  useEffect(() => { void checkLater(); }, [minute]);
  const comes = fresh && !quiet && !silent && Boolean(settings.style.toured) && path !== '/note' && (routine.length > 0 || Boolean(settings.style.sleep));
  const asks = waiting && (called || comes);
  const shown = !ringing && (step !== null || looking || asks);
  const done = () => { setStep(null); setFresh(false); setSince(null); callFlow(false); };
  const wait = () => { tick(); void askLater(); done(); };
  const leave = step === 'since' ? () => { setStep(null); setSince(null); } : step ? done : wait;
  useEffect(() => {
    if (!shown || step === 'talk') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { leave(); return true; });
    return () => back.remove();
  });
  /** What they are at today, themselves. */
  const events = shown ? onDay([...calendar.between(today(), today()), ...(settings.business ? work.between(today(), today()) : [])], today())
    .flatMap((e) => (e.source.kind === 'event' && e.from === today() && e.source.event.start_time && (!e.person || e.person === me.id) ? [{ title: e.title, place: e.source.event.place.trim(), ...lengthOf(e.source.event.start_time, e.source.event.end_time) }] : [])) : [];
  const next = events.filter((e) => e.from > minute).sort((a, b) => a.from - b.from)[0];
  // Looked up while Flow asks, so that it is known by the time they answer.
  const { find, ask } = useWays(next?.place ? [next.place] : [], shown);
  // Whoever is quick would otherwise be faster than today's appointments. Without a connection nobody waits for long.
  useEffect(() => { if (!shown) return; const enough = setTimeout(() => setPatient(false), 4000); return () => clearTimeout(enough); }, [shown]);
  const loading = patient && (calendar.events.isLoading || (settings.business && work.events.isLoading));
  if (!shown) return null;
  if (step === 'talk') return <FlowChat path="/day" first={['I’m not feeling well today', 'Help me keep today small']} onClose={done} />;

  const slept = sleptIn(started ? toMinute(started.up) : minute, usual);
  const first = firstUp(routine, marks, today());
  /** After the day has started: an appointment that is soon goes before questions about how they are. */
  const after = async (did: string[], more: boolean, asked = false) => {
    setLooking(true);
    const way = next?.place ? await find(next.place, asked ? 9000 : 2500).catch(() => null) : null;
    setLooking(false);
    const short = quickStart(routine.filter((r) => !did.includes(r.id) && (!r.private_to || r.private_to === me.id)), marks, today(), minute, events.map((e) => (e === next ? { ...e, way } : e)));
    if (short) { setQuick({ ...short, place: next!.place, way, did, more, asked }); setStep('quick'); } else if (asked) setStep('fits'); else if (more) setStep('feel'); else done();
  };
  const start = async (up: number) => {
    success();
    // How it goes on is known before it is saved.
    const asksMore = sleptIn(up, usual) > 0 || (settings.energy && !energy?.level);
    // Whoever starts now hasn't done anything yet.
    const items = up < minute ? maybeDone(routine, marks, today(), up, minute) : [];
    if (items.length) { setAlready({ items, did: [], more: asksMore }); setStep('already'); } else void after([], asksMore);
    if (!await save({ day: today(), up: toTime(up), felt: null })) setStep(null);
  };
  const goOn = async () => {
    // What isn't done yet comes next, from now on.
    const next = fromNow(already.items.filter((r) => !already.did.includes(r.id)).map((r) => routine.find((o) => o.id === r.id) ?? r), today(), minute);
    const saved = await act(() => Promise.all(already.items.map(({ id }) => {
      const mark = marks.find((m) => m.item_id === id);
      const did = already.did.includes(id);
      return saveMark(relationshipId, { day: today(), item_id: id, at: (did ? mark?.at : next.find((n) => n.id === id)?.at) ?? null, minutes: mark?.minutes ?? null, state: did ? 'done' : null });
    })));
    if (!saved) return;
    void after(already.did, already.more);
  };
  const keepShort = async () => {
    if (await act(() => Promise.all(quick!.marks.map((m) => saveMark(relationshipId, { day: today(), state: null, ...m }))))) { success(); done(); }
  };
  const flip = (id: string) => { tick(); setAlready((a) => ({ ...a, did: a.did.includes(id) ? a.did.filter((d) => d !== id) : [...a.did, id] })); };
  const feel = (felt: NonNullable<Morning['felt']>, level?: Level) => {
    tick();
    if (level) void saveDay(() => ({ level, budget: null }));
    void save({ day: today(), up: started?.up ?? toTime(minute), felt });
    if (felt === 'good') done(); else setStep('slow');
  };
  const say = step === 'fits' ? { title: 'There’s time for all of it', text: 'It isn’t far, so your day stays as it is.' } : step === 'quick' ? { title: quick!.title, text: quick!.text } : step === 'already' ? { title: 'What have you done already?', text: 'Tap what’s behind you. The rest comes next.' } : step === 'since' ? { title: 'When did you wake up?', text: 'Your day starts from there.' } : step === 'slow' ? { title: 'Then we take it slowly', text: `I’ve kept today light. ${first.length ? `${first[0]} comes first, and the rest can wait.` : 'Most of it can wait.'}` }
    : step === 'feel' ? { title: slept ? 'You slept longer than usual' : 'How much energy is there?', text: slept ? `By ${about(slept)}, and that’s fine. ${settings.energy ? 'How much energy is there?' : 'Are you okay?'}` : 'Then I know what is enough for today.' }
      : { title: `${minute < 12 * 60 ? 'Morning' : 'Hello'}, ${me.display_name}`, text: `It’s ${toTime(minute)}. Are we starting the day?` };
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} accessibilityViewIsModal testID="good-morning"
      style={[StyleSheet.absoluteFill, { zIndex: 45, justifyContent: 'flex-end', alignItems: 'center', padding: 14, paddingBottom: insets.bottom + 28, backgroundColor: 'rgba(0, 0, 0, 0.62)' }]}>
      <Swims><Octopus size={118} color={accent.strong} eyes={colors.surface} /></Swims>
      <Animated.View key={step ?? 'ask'} entering={FadeInDown.duration(260)} accessibilityRole="alert" onLayout={measure}
        style={{ width: '100%', maxWidth: 460, gap: space.m, paddingHorizontal: space.l + 4, paddingTop: 46, paddingBottom: point - 6 }}>
        <LongCell size={size} top={point} bottom={point} fill={colors.surface} line={accent.frame} />
        <T kind="heading" size={26} style={{ textAlign: 'center' }}>{say.title}</T>
        <T size={17} style={{ textAlign: 'center' }}>{say.text}</T>
        {step === null ? (
          <>
            {first.length ? <T kind="small" style={{ textAlign: 'center' }}>{`First ${first.join(', then ')}, whatever the time is.`}</T> : null}
            <Button icon="sunrise" label="Yes, start my day" busy={looking || loading} onPress={() => void start(minute)} />
            <Button kind="soft" icon="coffee" label="No, I was up earlier" onPress={() => { tick(); setStep('since'); }} />
            <Button small kind="plain" label="Not yet" onPress={wait} />
          </>
        ) : step === 'since' ? (
          <>
            {since ? (
              <>
                <TimeField label="Up since" value={since} onChange={setSince} />
                <Button label="That’s it" onPress={() => void start(Math.min(minute, toMinute(since)))} />
              </>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
                {/* One tap, and the day goes on. */}
                {upChoices(minute, usual).map((m) => <View key={m} style={{ flexGrow: 1, flexBasis: '28%' }}><Button kind="soft" label={toTime(m)} onPress={() => void start(m)} /></View>)}
              </View>
            )}
            {since ? null : <Button small kind="plain" label="Another time" onPress={() => { tick(); setSince(toTime(Math.floor(Math.max(0, minute - 60) / 5) * 5)); }} />}
            <Button small kind="plain" label="Not sure, just carry on" onPress={() => void start(upAsUsual(minute, usual, routine, today()))} />
          </>
        ) : step === 'already' ? (
          <>
            <ScrollView style={{ maxHeight: 290, flexGrow: 0 }} contentContainerStyle={{ gap: space.s }}>
              {already.items.map((r) => {
                const on = already.did.includes(r.id);
                return (
                  <Press key={r.id} accessibilityRole="checkbox" accessibilityLabel={r.title} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => flip(r.id)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 54, paddingHorizontal: space.l, ...stone, backgroundColor: on ? accent.soft : accent.sheet }}>
                    <Icon name={on ? 'check-circle' : 'circle'} size={22} color={on ? accent.strong : colors.muted} />
                    <T size={17} strong={on} style={{ flex: 1 }}>{r.title}</T>
                  </Press>
                );
              })}
            </ScrollView>
            <Button label={already.did.length ? 'Done, start my day' : 'None yet, start my day'} busy={busy} onPress={() => void goOn()} />
            {already.items.length > 1 && already.did.length < already.items.length ? <Button small kind="plain" label="All of it" onPress={() => { tick(); setAlready((a) => ({ ...a, did: a.items.map((r) => r.id) })); }} /> : null}
          </>
        ) : step === 'quick' ? (
          <>
            {quick!.ready ? <T kind="small" style={{ textAlign: 'center' }}>{quick!.way ? `Ready by ${quick!.ready}: it takes about ${inWords(quick!.way)} to get there.` : `Ready by ${quick!.ready} leaves half an hour to get there.`}</T> : null}
            {quick!.place && !quick!.way && quick!.asked ? <T kind="small" style={{ textAlign: 'center' }}>I can’t tell how far it is. You can set that under the address, in the calendar.</T> : quick!.place && !quick!.way ? <Button small kind="soft" icon="map-pin" label="How far is it really?" busy={looking} onPress={() => void ask().then((yes) => { if (yes) void after(quick!.did, quick!.more, true); })} /> : null}
            <Button icon="zap" label="Yes, the short version" busy={busy} onPress={() => void keepShort()} />
            <Button small kind="plain" label="No, leave my day as it is" onPress={() => { tick(); done(); }} />
          </>
        ) : step === 'fits' ? (
          <Button label="Okay" onPress={() => { if (quick?.more) setStep('feel'); else done(); }} />
        ) : step === 'feel' ? (
          <>
            {settings.energy ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>{levels.map((l) => <View key={l.value} style={{ flexGrow: 1, flexBasis: '40%' }}><Button kind="soft" label={l.label} onPress={() => feel(feltBy[l.value], l.value)} /></View>)}</View>
              : answers.map((a) => <Button key={a.value} kind={a.value === 'good' ? 'solid' : 'soft'} label={a.label} onPress={() => feel(a.value)} />)}
            <Button small kind="plain" label="Skip" onPress={done} />
            <T kind="small" size={12.5} style={{ textAlign: 'center' }}>Only you can see this.</T>
          </>
        ) : (
          <>
            <Button label="Okay" onPress={done} />
            {settings.style.flow?.off ? null : <Button kind="soft" premium={locked} icon="message-circle" label="Talk to Flow" onPress={() => setStep('talk')} />}
          </>
        )}
      </Animated.View>
    </Animated.View>
  );
}

/** Up and down, slowly. */
function Swims({ children }: { children: ReactNode }) {
  const y = useSharedValue(30);
  useEffect(() => { y.set(withSequence(withTiming(-6, { duration: 700 }), withRepeat(withSequence(withTiming(6, { duration: 1600 }), withTiming(-6, { duration: 1600 })), -1))); }, [y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View aria-hidden style={[{ marginBottom: -8, zIndex: 1 }, style]}>{children}</Animated.View>;
}

/** When the day started, to put it right. Before that: a way to start it. */
export function DayStart() {
  const { started, waiting, minute } = useMorning();
  const { couple } = useCouple();
  const forKids = (useRoutine().data ?? []).some((r) => r.for_kids);
  const save = useSaveMorning();
  const [open, setOpen] = useState(false);
  if (waiting) return <Button small icon="sunrise" label="Start my day" onPress={() => { tick(); callFlow(); }} />;
  if (!started) return null;
  const time = started.up.slice(0, 5);
  return (
    <>
      <Button small kind="plain" icon="sunrise" label={`Your day started at ${time}`} onPress={() => { tick(); setOpen(true); }} />
      {open ? (
        <Sheet title="When did your day start?" onClose={() => setOpen(false)}>
          <T kind="small">{`Meals and the rest of your routine move along with it. Appointments stay where they are.${forKids ? ` ${couple ? 'On a child’s own tablet, their part follows whichever of you is up first' : 'The kids’ part moves along too'}.` : ''}`}</T>
          <TimeField label="Up since" value={time} onChange={(up) => { if (up) void save({ ...started, up: toTime(Math.min(minute, toMinute(up))) }); }} />
          <Button kind="soft" label="I haven’t started yet" onPress={() => { setOpen(false); void askLater(); void save(null); }} />
          <Button label="Done" onPress={() => setOpen(false)} />
        </Sheet>
      ) : null}
    </>
  );
}
