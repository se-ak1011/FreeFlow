import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Field, Sheet } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Cell } from '@/components/organic';
import { Button, IconButton, T, useAccent, useLook } from '@/components/ui';
import { confirm } from '@/lib/dialogs';
import { success, tick } from '@/lib/haptics';
import { radius, space } from '@/theme';
import { countdown, daysLabel, inWords, minute, nextRing, timeLeft, timerName, type Alarm, type Timer } from './clock';
import { useSettings } from '@/features/account/session';
import { useAsk } from './allowed';
import { SleepSheet } from './sleep';
import { lookOf } from './dial';
import { deleteAlarm, pauseTimer, resumeTimer, saveAlarm, startTimer, stopRing, switchAlarm, useNow } from './store';

/** How much time is left, as a slice that gets smaller. You see it without reading. */
export function Disc({ share, size, color, faded }: { share: number; size: number; color: string; faded: string }) {
  const r = size / 4;
  const around = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }, { scaleY: -1 }] }} aria-hidden>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={faded} />
      {share > 0 ? <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={size / 2} strokeDasharray={[around * Math.min(1, share), around]} /> : null}
    </Svg>
  );
}

/** The smallest version, for a folded card. */
export function MiniTimer({ timer, color, faded }: { timer: Timer; color: string; faded: string }) {
  const left = timeLeft(timer, useNow(timer.ends !== null));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <T strong size={14} color={color}>{countdown(left)}</T>
      <Disc share={left / timer.length} size={26} color={color} faded={faded} />
    </View>
  );
}

export function TimerRow({ timer, large }: { timer: Timer; large?: boolean }) {
  const accent = useAccent();
  const colors = useColors();
  const running = timer.ends !== null;
  const left = timeLeft(timer, useNow(running));
  const name = timerName(timer);
  const done = left === 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: large ? space.l : space.m }}>
      <View style={!running && { opacity: 0.55 }}><Disc share={left / timer.length} size={large ? 112 : 48} color={accent.strong} faded={accent.soft} /></View>
      <View style={{ flex: 1 }}>
        <T kind="small" numberOfLines={2} color={large ? colors.ink : undefined}>{name}</T>
        <T kind="heading" size={large ? 34 : 21} accessibilityRole="timer" accessibilityLabel={done ? `${name}: time’s up` : `${name}: ${inWords(left).slice(3)} left`} numberOfLines={1}>{done ? 'Time’s up' : countdown(left)}</T>
        {large ? <T kind="small" size={13}>{running ? `of ${inWords(timer.length).slice(3)}` : 'Paused'}</T> : null}
      </View>
      {done ? null : <IconButton name={running ? 'pause' : 'play'} label={`${running ? 'Pause' : 'Go on with'} ${name}`} onPress={() => { tick(); void (running ? pauseTimer : resumeTimer)(timer.id); }} />}
      <IconButton name={done ? 'check' : 'x'} label={`${done ? 'Put away' : 'Stop'} ${name}`} color={done ? undefined : colors.muted} onPress={() => { tick(); void stopRing(timer.id); }} />
    </View>
  );
}

const presets = [5, 10, 15, 25, 45];
/** One tap and it runs. */
export function QuickTimers({ alone, onOther }: { /** Without the clock. */ alone?: boolean; /** Turning the clock to the minutes. */ onOther: () => void }) {
  const styles = useStyles();
  const accent = useAccent();
  const ask = useAsk();
  const { settings } = useSettings();
  const chip = (text: string, label: string, onPress: () => void, low = false) => (
    <Press key={label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.preset, low && { marginTop: 18 }]}>
      <Cell width={56} fill={accent.soft}><T strong size={18} color={accent.strong}>{text}</T></Cell>
    </Press>
  );
  return (
    <View style={{ gap: space.s }}>
      <T kind="small">{alone ? 'Tap the minutes, or press the clock on Home to count' : lookOf(settings.style.clock) === 'analog' ? 'Press the clock to count. For a timer, pull the long hand or tap the minutes' : 'Press the clock to count, or tap the minutes for a timer'}</T>
      <View style={styles.presets}>
        {presets.map((m, i) => chip(String(m), `${m} minute timer`, () => { success(); void startTimer(m * minute).then(() => ask('timer')); }, i % 2 === 1))}
        {chip('…', 'Another timer', () => { tick(); onOther(); }, presets.length % 2 === 1)}
      </View>
    </View>
  );
}

const whole = (text: string, most: number) => Math.min(most, Number(text.replace(/\D/g, '')) || 0);

export function TimerSheet({ onClose, onStarted }: { onClose: () => void; onStarted?: () => void }) {
  const ask = useAsk();
  const [label, setLabel] = useState('');
  const [hours, setHours] = useState('');
  const [minutes, setMinutes] = useState('');
  const names = ['Oven', 'Washing machine', 'Dryer', 'Dishwasher'];
  const length = (whole(hours, 23) * 60 + whole(minutes, 999)) * minute;
  return (
    <Sheet title="New timer" onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <View style={{ flex: 1 }}><Field label="Hours" value={hours} onChangeText={setHours} keyboardType="number-pad" maxLength={2} placeholder="0" /></View>
        <View style={{ flex: 1 }}><Field label="Minutes" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" maxLength={3} placeholder="20" /></View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {[10, 20, 30, 45, 60, 90].map((m) => <Button key={m} small kind={length === m * minute ? 'solid' : 'soft'} label={inWords(m * minute).slice(3).replace(/ minutes?/, ' min').replace(/ hours?/, ' h')} name={`${m} minutes`} onPress={() => { tick(); setHours(m >= 60 ? String(Math.floor(m / 60)) : ''); setMinutes(m % 60 ? String(m % 60) : ''); }} />)}
      </View>
      <Field label="What for? (optional)" value={label} onChangeText={setLabel} maxLength={40} placeholder="Pasta" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {names.map((name) => <Button key={name} small kind={label === name ? 'solid' : 'soft'} label={name} onPress={() => { tick(); setLabel(label === name ? '' : name); }} />)}
      </View>
      <Button label={length ? `Start, ${inWords(length).slice(3)}` : 'Start'} icon="play" disabled={!length} onPress={() => { success(); onClose(); onStarted?.(); void startTimer(length, label.trim()).then(() => ask('timer')); }} />
    </Sheet>
  );
}

export function AlarmRow({ alarm, onEdit }: { alarm: Alarm; onEdit: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const now = useNow(false);
  const ask = useAsk();
  const { on, next, snooze } = alarm;
  const active = on || snooze !== null;
  const rings = snooze ? snooze.at : on ? next : null;
  return (
    <View style={styles.alarm}>
      <Press accessibilityRole="button" accessibilityLabel={`Change the alarm at ${alarm.time}${alarm.label ? `, ${alarm.label}` : ''}`} onPress={onEdit} style={{ flex: 1 }}>
        <T kind="heading" size={27} accessibilityRole="none" color={active ? colors.ink : colors.muted}>{alarm.time}</T>
        <T kind="small" numberOfLines={2}>{[alarm.label, daysLabel(alarm.days)].filter(Boolean).join(', ')}</T>
        {rings && rings > now ? <T kind="small" size={13} color={accent.strong}>{snooze ? 'Snoozed, rings' : 'Rings'} {inWords(rings - now)}</T> : null}
      </Press>
      <Press accessibilityRole="switch" accessibilityLabel={`Alarm at ${alarm.time}`} accessibilityState={{ checked: active }} aria-checked={active} hitSlop={8}
        onPress={() => { tick(); void switchAlarm(alarm.id, !active).then(() => (active ? undefined : ask('alarm'))); }} style={[styles.switch, { backgroundColor: active ? accent.fill : colors.off, alignItems: active ? 'flex-end' : 'flex-start' }]}>
        <View style={styles.knob} />
      </Press>
    </View>
  );
}

const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** One that belongs to the sleep schedule is changed there. */
export const AlarmSheet = (props: { alarm?: Alarm; onClose: () => void }) => (props.alarm?.wake ? <SleepSheet onClose={props.onClose} /> : <AlarmForm {...props} />);

function AlarmForm({ alarm, onClose }: { alarm?: Alarm; onClose: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const ask = useAsk();
  const [hour, setHour] = useState(Number(alarm?.time.slice(0, 2) ?? 7));
  const [min, setMin] = useState(Number(alarm?.time.slice(3) ?? 30));
  const [label, setLabel] = useState(alarm?.label ?? '');
  const [days, setDays] = useState(alarm?.days ?? []);
  const now = useNow(false);
  const time = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  return (
    <Sheet title={alarm ? 'Change alarm' : 'New alarm'} onClose={onClose}>
      <View style={styles.time}>
        <Dial label="Hour" value={hour} count={24} step={1} onChange={setHour} />
        <T kind="heading" size={44} accessibilityRole="none">:</T>
        <Dial label="Minute" value={min} count={60} step={5} onChange={setMin} />
      </View>
      <T kind="small" color={accent.strong} style={{ textAlign: 'center' }}>Rings {inWords(nextRing(time, days, now) - now)}</T>
      <View style={{ gap: space.s }}>
        <T kind="label">Repeat: {daysLabel(days).toLowerCase() === 'once' ? 'no, just once' : daysLabel(days)}</T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {letters.map((l, i) => {
            const on = days.includes(i + 1);
            return (
              <Press key={i} accessibilityRole="checkbox" accessibilityLabel={dayNames[i]} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); setDays(on ? days.filter((d) => d !== i + 1) : [...days, i + 1].sort()); }}
                style={[styles.day, { borderColor: colors.line }, on && accent.solid, on && { borderColor: accent.fill }]}>
                <T kind="label" color={on ? accent.on : colors.ink}>{l}</T>
              </Press>
            );
          })}
        </View>
      </View>
      <Field label="What for? (optional)" value={label} onChangeText={setLabel} maxLength={40} placeholder="School run" />
      <Button label="Save alarm" onPress={() => { success(); onClose(); void saveAlarm({ id: alarm?.id, time, label: label.trim(), days }).then(() => ask('alarm')); }} />
      {alarm ? <Button kind="danger" label="Delete alarm" onPress={() => confirm('Delete this alarm?', `${alarm.time}${alarm.label ? `, ${alarm.label}` : ''}`, 'Delete', () => { onClose(); void deleteAlarm(alarm.id); })} /> : null}
    </Sheet>
  );
}

/** A number to step through or type over. */
function Dial({ label, value, count, step, onChange }: { label: string; value: number; count: number; step: number; onChange: (value: number) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { lettering } = useLook();
  const [typing, setTyping] = useState<string | null>(null);
  const turn = (by: number) => { tick(); setTyping(null); onChange((by > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step + count) % count); };
  return (
    <View style={{ alignItems: 'center' }}>
      <IconButton name="chevron-up" label={`${label} later`} onPress={() => turn(1)} />
      <TextInput accessibilityLabel={label} value={typing ?? String(value).padStart(2, '0')} keyboardType="number-pad" maxLength={2} selectTextOnFocus
        onFocus={() => setTyping(String(value).padStart(2, '0'))} onBlur={() => setTyping(null)} onChangeText={(text) => { const digits = text.replace(/\D/g, ''); setTyping(digits); if (digits) onChange(Math.min(count - 1, Number(digits))); }}
        style={[styles.dial, { color: colors.ink, borderColor: colors.line, fontFamily: lettering.heading, fontSize: 40 * lettering.headingScale }]} />
      <IconButton name="chevron-down" label={`${label} earlier`} onPress={() => turn(-1)} />
    </View>
  );
}

const useStyles = themed((colors) => ({
  presets: { flexDirection: 'row', justifyContent: 'center' },
  preset: { alignItems: 'center', justifyContent: 'center' },
  alarm: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.s, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  switch: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF' },
  time: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.m },
  dial: { outlineWidth: 0, width: 96, height: 76, paddingVertical: 0, textAlign: 'center', borderWidth: 1, borderRadius: radius.m, backgroundColor: colors.surface },
  day: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
}));
