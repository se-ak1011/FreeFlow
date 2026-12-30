import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg from 'react-native-svg';
import { Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Lock } from '@/components/premium';
import { Button, Empty, Icon, IconButton, T, useAccent } from '@/components/ui';
import { useSettings } from '@/features/account/session';
import { success, tick } from '@/lib/haptics';
import { radius, space } from '@/theme';
import { useAsk } from './allowed';
import { clockTime, countdown, inWords, minute, plans, timeLeft, timerName, type Alarm } from './clock';
import { angleAt, clockLooks, dragged, firstTimer, furthest, hands, lookOf, minutesAt, onHand, shareOf, turned } from './dial';
import { ClockDrawing, DialParts, HandsDrawing } from './faces';
import { AlarmRow, AlarmSheet, TimerSheet } from './parts';
import { changeTimer, clearWatch, startTimer, stopRing, useClock, useNow } from './store';
import { ClearCount, Counted, useClockPress } from './watch';

/** When a hand was last let go: that isn't a press on the clock. */
const letGo = { at: 0 };
const pulled = () => { letGo.at = Date.now(); };
const justPulled = () => Date.now() - letGo.at < 400;
const short = (n: number) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`);

/** The clock on the page. Pull its long hand for a timer, or press it to count up; while either runs, pressing it pauses. */
export function LiveClock({ size, wide, bare, setting, onSetting }: { size: number; /** The alarms are next to it already. */ bare?: boolean; /** With the words beside it. */ wide?: boolean; setting: boolean; onSetting: (on: boolean) => void }) {
  const clock = useClock();
  const accent = useAccent();
  const { settings } = useSettings();
  const timer = firstTimer(clock.timers);
  const now = useNow(Boolean(timer && timer.ends !== null));
  const [alarms, setAlarms] = useState(false);
  const ask = useAsk();
  /** While a hand is being pulled: where the finger is, and how far the hand is from now. Both in degrees. */
  const [pull, setPull] = useState<{ last: number; ahead: number } | null>(null);
  const count = useClockPress();
  if (setting) return <SetTimer onClose={() => onSetting(false)} />;
  const left = timer ? timeLeft(timer, now) : 0;
  const paused = timer?.ends === null;
  const next = plans(clock, now).filter((p) => p.kind === 'alarm').sort((a, b) => a.at - b.at)[0];
  const press = () => {
    if (justPulled()) return;
    count.press();
  };
  const name = timer ? timerName(timer) : '';
  const look = lookOf(settings.style.clock);
  const minutes = pull ? Math.round(pull.ahead / 6) : 0;
  const start = left / minute;
  const grip = (hands(now).minute + start * 6) % 360;
  // Only from the hand itself, so that the page still scrolls with a finger on the clock.
  const hand = Gesture.Pan().runOnJS(true).minDistance(3)
    .onTouchesDown((e, state) => { const [t] = e.allTouches; if (!t || e.numberOfTouches > 1 || !onHand(t.x, t.y, size, grip)) state.fail(); })
    .onStart((e) => {
      // In a browser it goes on after failing.
      if (!onHand(e.x - e.translationX, e.y - e.translationY, size, grip)) return;
      const last = angleAt(e.x, e.y, size);
      tick();
      setPull({ last, ahead: Math.max(0, start * 6 + turned(grip, last)) });
    })
    .onUpdate((e) => {
      const to = angleAt(e.x, e.y, size);
      if (pull && Math.round((pull.ahead + turned(pull.last, to)) / 6) !== minutes) tick();
      setPull((p) => p && { last: to, ahead: Math.min(furthest, Math.max(0, p.ahead + turned(p.last, to))) });
    })
    .onEnd(() => {
      if (!pull) return;
      pulled();
      if (!minutes) return;
      success();
      // Someone who asks for minutes is done counting.
      if (count.watch) void clearWatch();
      void (timer ? changeTimer(timer.id, minutes * minute) : startTimer(minutes * minute)).then(() => ask('timer'));
    })
    .onFinalize(() => setPull(null));
  // Digits already say it.
  const said = look !== 'digital' || left === 0;
  return (
    <View style={[{ alignItems: 'center', gap: space.s }, wide && { flexDirection: 'row', gap: space.l, justifyContent: 'center' }]}>
      <Press accessibilityRole="button" onPress={press}
        accessibilityLabel={count.watch ? count.says : !timer ? `It’s ${clockTime(now)}. Press to start counting${look === 'analog' ? ', or pull the long hand for a timer' : ''}` : left === 0 ? `${name}: time’s up. Put it away` : `${paused ? 'Go on with' : 'Pause'} ${name}`}>
        {look === 'analog' && !(timer && left === 0) ? (
          <GestureDetector gesture={hand}>
            <View testID="hands" style={{ width: size, height: size }}><HandsDrawing size={size} paint={accent} now={now} ahead={pull ? minutes : start} faded={paused && !pull} /></View>
          </GestureDetector>
        ) : <ClockDrawing look={look} size={size} paint={accent} now={now} timer={timer ? { left, share: shareOf(left, timer.length), part: left / timer.length, paused } : null} />}
      </Press>
      <View style={{ alignItems: wide ? 'flex-start' : 'center' }}>
        {pull ? (
          <>
            <T kind="heading" size={24} accessibilityRole="none" style={{ paddingHorizontal: 4 }}>{minutes ? short(minutes) : clockTime(now)}</T>
            <View style={styles.bell}><T kind="small" size={13.5}>{minutes ? `until ${clockTime(now + minutes * minute)}` : 'Pull it forward'}</T></View>
          </>
        ) : count.watch ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><Counted size={28} /><ClearCount /></View>
        ) : timer ? (
          <>
            <T kind={said ? 'heading' : 'small'} size={said ? 24 : 1} accessibilityRole="timer" accessibilityLabel={left === 0 ? `${name}: time’s up` : `${name}: ${inWords(left).slice(3)} left`} numberOfLines={1} style={said ? { paddingHorizontal: 4 } : { height: 1, opacity: 0 }}>{left === 0 ? 'Time’s up' : countdown(left)}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T kind="small" size={13} numberOfLines={1} style={{ flexShrink: 1, maxWidth: 120 }}>{paused ? `${name}, paused` : name}{clock.timers.length > 1 ? `, +${clock.timers.length - 1}` : ''}</T>
              <IconButton name={left === 0 ? 'check' : 'x'} label={`${left === 0 ? 'Put away' : 'Stop'} ${name}`} onPress={() => { tick(); void stopRing(timer.id); }} />
            </View>
          </>
        ) : (
          <>
            {look === 'digital' ? null : <T kind="heading" size={24} accessibilityRole="none" style={{ paddingHorizontal: 4 }}>{clockTime(now)}</T>}
            {bare ? null : <Press accessibilityRole="button" accessibilityLabel={next ? `Alarms. The next one is at ${clockTime(next.at)}` : 'Alarms'} hitSlop={8} onPress={() => { tick(); setAlarms(true); }} style={styles.bell}>
              <Icon name="bell" size={14} color={accent.strong} /><T kind="small" size={13.5} strong color={accent.strong}>{next ? clockTime(next.at) : 'Alarms'}</T>
            </Press>}
          </>
        )}
      </View>
      {alarms ? <AlarmsSheet onClose={() => setAlarms(false)} /> : null}
    </View>
  );
}

let last = 15;
/** The clock as something to turn: a tap or a drag round the dial chooses the minutes. */
function SetTimer({ onClose }: { onClose: () => void }) {
  const accent = useAccent();
  const colors = useColors();
  const ask = useAsk();
  const [minutes, setMinutes] = useState(last);
  const [more, setMore] = useState(false);
  const size = 236;
  const put = (n: number) => { if (n !== minutes) tick(); setMinutes(n); };
  // In JavaScript, because every minute on the way is said and drawn.
  const drag = Gesture.Pan().runOnJS(true).minDistance(6).onUpdate((e) => put(dragged(minutes, minutesAt(e.x, e.y, size, 1))));
  const tap = Gesture.Tap().runOnJS(true).onEnd((e) => put(minutesAt(e.x, e.y, size, 5)));
  const step = (by: number) => put(Math.min(60, Math.max(1, minutes + by)));
  const start = () => { last = minutes; success(); onClose(); void startTimer(minutes * minute).then(() => ask('timer')); };
  return (
    <View style={{ alignItems: 'center', gap: space.m }}>
      <GestureDetector gesture={Gesture.Exclusive(drag, tap)}>
        <View testID="dial" accessible accessibilityRole="adjustable" accessibilityLabel="Minutes" accessibilityValue={{ min: 1, max: 60, now: minutes, text: `${minutes} minutes` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 5 : -5)} style={{ width: size, height: size }}>
          <Svg width={size} height={size} viewBox="0 0 100 100"><DialParts paint={accent} share={minutes / 60} minutes plate={colors.well} ink={colors.ink} /></Svg>
          <View pointerEvents="none" style={[styles.middle, { backgroundColor: colors.surface, borderColor: accent.strong }]}><T kind="heading" size={27} allowFontScaling={false}>{String(minutes)}</T><T kind="small" size={11} allowFontScaling={false}>min</T></View>
        </View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <IconButton name="minus" label="One minute less" onPress={() => step(-1)} />
        <Button icon="play" label="Start" name={`Start ${minutes} minutes`} onPress={start} />
        <IconButton name="plus" label="One minute more" onPress={() => step(1)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        <Button small kind="plain" label="Longer, or with a name" onPress={() => setMore(true)} />
        <Button small kind="plain" label="Not now" name="No timer now" onPress={() => { tick(); onClose(); }} />
      </View>
      {more ? <TimerSheet onClose={() => setMore(false)} onStarted={onClose} /> : null}
    </View>
  );
}

/** All alarms, over whatever page someone is on. */
function AlarmsSheet({ onClose }: { onClose: () => void }) {
  const { alarms } = useClock();
  const [editing, setEditing] = useState<Alarm | 'new' | null>(null);
  if (editing) return <AlarmSheet alarm={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />;
  return (
    <Sheet title="Alarms" onClose={onClose}>
      {alarms.length ? <View>{alarms.map((a) => <AlarmRow key={a.id} alarm={a} onEdit={() => setEditing(a)} />)}</View> : <Empty text="For waking up, medication or leaving on time." />}
      <Button icon="plus" label="New alarm" onPress={() => setEditing('new')} />
    </Sheet>
  );
}

/** Which clock someone likes to look at. */
export function ClockLooks({ titled }: { /** It has a title above it already. */ titled?: boolean }) {
  const { settings, change } = useSettings();
  const accent = useAccent();
  const colors = useColors();
  const now = useNow(false);
  const chosen = lookOf(settings.style.clock);
  return (
    <View style={{ gap: space.s }}>
      {titled ? null : <T kind="small">Your clock</T>}
      <View accessibilityRole="radiogroup" accessibilityLabel="Your clock" style={{ flexDirection: 'row', gap: 6 }}>
        {clockLooks.map((l) => (
          <Press key={l.value} accessibilityRole="radio" accessibilityLabel={l.label} accessibilityState={{ checked: l.value === chosen }} aria-checked={l.value === chosen}
            onPress={() => { tick(); void change({ style: { ...settings.style, clock: l.value } }); }} style={[styles.look, { borderColor: l.value === chosen ? accent.strong : colors.line }]}>
            <ClockDrawing look={l.value} size={46} paint={accent} now={now} />
            <T kind="small" size={12}>{l.label}</T>
            {'premium' in l ? <Lock corner small /> : null}
          </Press>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bell: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 30 },
  middle: { position: 'absolute', left: '34%', top: '34%', width: '32%', height: '32%', borderRadius: 99, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  look: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 8, borderWidth: 2, borderRadius: radius.s },
});
