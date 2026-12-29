import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View,
  type TextInputProps,
} from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addMonths, dayLabel, monthGrid, monthLabel, today } from '@/lib/dates';
import { radius, space } from '@/theme';
import { tick } from '@/lib/haptics';
import { themed, useColors } from './look';
import { Lock } from './premium';
import { Press } from './motion';
import { Cell, LongCell, useSize } from './organic';
import { Bare, Brief, Button, Icon, IconButton, T, useAccent, useLook, type IconName } from './ui';

const point = 66;
/** For creating and editing: a cell of the honeycomb that comes up from below. */
export function Sheet({ title, sign, onClose, children }: { title: string; /** In a cell on the point, for one that opens from Home. */ sign?: ReactNode; onClose: () => void; children: ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { sheet, frame, cell } = useAccent();
  const [size, measure] = useSize();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View onLayout={measure} style={[styles.sheet, { paddingBottom: insets.bottom + space.l }]}>
          {/* Its lower half is below the screen. */}
          <LongCell size={{ width: size.width, height: size.height + 40 }} top={point} bottom={0} fill={sheet} line={frame} />
          <View style={styles.sheetHead}>
            {sign ? <View aria-hidden style={styles.sign}><Cell width={66} fill={cell.fill} line={frame} shadow={cell.shadow}>{sign}</Cell></View> : null}
            <View style={{ width: 44 }} />
            <T kind="heading" style={{ flex: 1, textAlign: 'center' }}>{title}</T>
            <IconButton name="x" label="Close" onPress={onClose} color={colors.muted} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.l }}><Bare value={false}><Brief value={false}>{children}</Brief></Bare></ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Field({ label, hint, multiline, style, ...input }: TextInputProps & { label: string; hint?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const { lettering } = useLook();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T kind="label">{label}</T>
      {hint ? <T kind="small">{hint}</T> : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...input}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { fontFamily: lettering.body, fontSize: 16 * lettering.bodyScale }, multiline && styles.multiline, focused && { borderColor: accent.strong }, style]}
      />
    </View>
  );
}

export function Chips<V extends string | number | boolean | null>({ label, options, value, onChange }: {
  label?: string;
  options: readonly { value: V; label: string; /** A small drawing before the words. */ picture?: ReactNode; premium?: boolean }[];
  value: V;
  onChange: (value: V) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  return (
    <View style={{ gap: space.s }}>
      {label ? <T kind="label">{label}</T> : null}
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <Press key={String(option.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on}
              onPress={() => { tick(); onChange(option.value); }}
              style={[styles.chip, on && accent.solid, on && { borderColor: accent.fill }]}>
              {option.picture}
              <T kind="small" color={on ? accent.on : colors.ink}>{option.label}</T>
              {option.premium ? <Lock size={11} color={on ? accent.on : colors.muted} /> : null}
            </Press>
          );
        })}
      </View>
    </View>
  );
}

/** Like chips, but any number of them, or none. */
export function Picks<V extends string | number>({ label, options, values, onChange }: { label?: string; options: readonly { value: V; label: string }[]; values: V[]; onChange: (values: V[]) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  return (
    <View style={{ gap: space.s }}>
      {label ? <T kind="label">{label}</T> : null}
      <View style={styles.chips}>
        {options.map(({ value, label: name }) => {
          const on = values.includes(value);
          return (
            <Press key={String(value)} accessibilityRole="checkbox" accessibilityLabel={name} accessibilityState={{ checked: on }} aria-checked={on}
              onPress={() => { tick(); onChange(on ? values.filter((v) => v !== value) : [...values, value]); }} style={[styles.chip, on && accent.solid, on && { borderColor: accent.fill }]}>
              <T kind="small" color={on ? accent.on : colors.ink}>{name}</T>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

/** Two to four short options side by side, in one bar. */
export function Segments<V extends string | number | boolean>({ label, name = label, options, value, onChange }: {
  label?: string;
  /** For screen readers, when there is no label. */
  name?: string;
  options: readonly { value: V; label: string; /** Wears a tiny lock: it will belong to the paid plan. */ premium?: boolean }[];
  value: V;
  onChange: (value: V) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  return (
    <View style={{ gap: space.s }}>
      {label ? <T kind="label">{label}</T> : null}
      <View style={[styles.segments, { backgroundColor: accent.soft }]} accessibilityRole="radiogroup" accessibilityLabel={name}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <Press key={String(option.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(option.value); }}
              style={[styles.segment, on && accent.solid]}>
              <T strong={on} size={14} color={on ? accent.on : colors.ink} style={{ textAlign: 'center' }}>{option.label}</T>
              {option.premium ? <Lock corner small color={on ? accent.on : undefined} size={10} /> : null}
            </Press>
          );
        })}
      </View>
    </View>
  );
}

/** A line in a list that switches something on or off. */
export function SwitchRow({ title, premium, detail, icon, on, onChange }: { title: string; /** Wears a tiny lock. */ premium?: boolean; detail?: string; icon?: IconName; on: boolean; onChange: (on: boolean) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={title} accessibilityHint={detail} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(!on); }} style={styles.switchRow}>
      {icon ? <View style={[styles.switchIcon, { backgroundColor: accent.soft }]}><Icon name={icon} size={19} color={accent.strong} /></View> : null}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T kind="label" style={{ flexShrink: 1 }}>{title}</T>{premium ? <Lock /> : null}</View>
        {detail ? <T kind="small">{detail}</T> : null}
      </View>
      <View style={[styles.switch, { backgroundColor: on ? accent.fill : colors.off }]}>
        <Animated.View layout={LinearTransition.duration(180)} style={[styles.knob, { alignSelf: on ? 'flex-end' : 'flex-start' }]} />
      </View>
    </Pressable>
  );
}

/** A small caption with what belongs to it, and perhaps a note below. */
export const Group = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => {
  const colors = useColors();
  const styles = useStyles();
  return (
  <View style={{ gap: space.s }}>
    <T kind="label" color={colors.muted} accessibilityRole="header" style={styles.caption}>{title}</T>
    {children}
    {note ? <T kind="small" style={styles.caption}>{note}</T> : null}
  </View>
);
};

/** One-to-five answer with a word at each end. */
export function Scale({ label, low, high, value, onChange }: {
  label: string; low: string; high: string; value: number | null; onChange: (value: number) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  return (
    <View style={{ gap: space.s }}>
      <T kind="label">{label}</T>
      <View style={{ flexDirection: 'row', gap: space.s }} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Press key={n} accessibilityRole="radio" accessibilityLabel={`${label} ${n} of 5`} accessibilityState={{ checked: value === n }} aria-checked={value === n}
            onPress={() => { tick(); onChange(n); }}
            style={[styles.step, value === n && accent.solid, value === n && { borderColor: accent.fill }]}>
            <T kind="label" color={value === n ? accent.on : colors.ink}>{n}</T>
          </Press>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T kind="small">{low}</T>
        <T kind="small">{high}</T>
      </View>
    </View>
  );
}

export function MonthGrid({ month, onMonth, selected, onSelect, marked }: {
  month: string;
  onMonth: (month: string) => void;
  selected: string | null;
  onSelect: (day: string) => void;
  marked?: Set<string>;
}) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const now = today();
  return (
    <View style={{ gap: space.s }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton name="chevron-left" label="Previous month" onPress={() => onMonth(addMonths(month, -1))} />
        <T kind="label" style={{ flex: 1, textAlign: 'center' }}>{monthLabel(month)}</T>
        <IconButton name="chevron-right" label="Next month" onPress={() => onMonth(addMonths(month, 1))} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
          <T key={d} kind="small" style={styles.weekday}>{d}</T>
        ))}
      </View>
      {monthGrid(month).map((week, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {week.map((day, j) => {
            if (!day) return <View key={j} style={styles.day} />;
            const on = day === selected;
            return (
              <Pressable key={j} style={styles.day} accessibilityRole="button" onPress={() => onSelect(day)}
                accessibilityLabel={`${dayLabel(day)}${marked?.has(day) ? ', has events' : ''}`} accessibilityState={{ selected: on }}>
                <View style={[styles.dayInner, day === now && { backgroundColor: accent.soft }, on && accent.solid]}>
                  <T kind="small" color={on ? accent.on : colors.ink}>{Number(day.slice(8))}</T>
                  <View style={[styles.mark, marked?.has(day) && { backgroundColor: on ? accent.on : accent.strong }]} />
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Picker({ label, text, icon, onOpen, onClear }: {
  label: string; text: string | null; icon: 'calendar' | 'clock'; onOpen: () => void; onClear?: () => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <T kind="label">{label}</T>
      <View style={[styles.input, styles.picker]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${text ?? 'not set'}`} onPress={onOpen} style={styles.pickerHit}>
          <Icon name={icon} size={18} color={colors.muted} />
          <T color={text ? colors.ink : colors.muted}>{text ?? 'Not set'}</T>
        </Pressable>
        {text && onClear ? <IconButton name="x" label={`Clear ${label.toLowerCase()}`} onPress={onClear} color={colors.muted} /> : null}
      </View>
    </View>
  );
}

export function DateField({ label, value, onChange, optional }: {
  label: string; value: string | null; onChange: (value: string | null) => void; optional?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState((value ?? today()).slice(0, 7));
  return (
    <>
      <Picker label={label} icon="calendar" text={value ? dayLabel(value) : null}
        onOpen={() => { setMonth((value ?? today()).slice(0, 7)); setOpen(true); }}
        onClear={optional ? () => onChange(null) : undefined} />
      {open ? (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <MonthGrid month={month} onMonth={setMonth} selected={value} onSelect={(day) => { onChange(day); setOpen(false); }} />
        </Sheet>
      ) : null}
    </>
  );
}

const hours = Array.from({ length: 24 }, (_, i) => ({ value: String(i).padStart(2, '0'), label: String(i).padStart(2, '0') }));
const minutes = Array.from({ length: 12 }, (_, i) => ({ value: String(i * 5).padStart(2, '0'), label: String(i * 5).padStart(2, '0') }));

/** Time of day as 'HH:MM'. */
export function TimeField({ label, value, onChange }: { label: string; value: string | null; onChange: (value: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [h, m] = (value ?? '09:00').split(':');
  return (
    <>
      <Picker label={label} icon="clock" text={value} onOpen={() => { if (!value) onChange('09:00'); setOpen(true); }} onClear={() => onChange(null)} />
      {open ? (
        <Sheet title={`${label}: ${h}:${m}`} onClose={() => setOpen(false)}>
          <Chips label="Hour" options={hours} value={h} onChange={(v) => onChange(`${v}:${m}`)} />
          <Chips label="Minutes" options={minutes} value={m} onChange={(v) => onChange(`${h}:${v}`)} />
          <Button label="Done" onPress={() => setOpen(false)} />
        </Sheet>
      ) : null}
    </>
  );
}

const useStyles = themed((colors) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.shade },
  sheet: { maxHeight: '91%', width: '100%', maxWidth: 680, alignSelf: 'center', padding: space.l, paddingTop: 0, gap: space.m },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingTop: point - 16 },
  sign: { position: 'absolute', top: -38, left: 0, right: 0, alignItems: 'center' },
  input: { outlineWidth: 0, minHeight: 50, borderWidth: 1, borderColor: colors.line, borderRadius: 24, backgroundColor: colors.surface, paddingHorizontal: space.l, color: colors.ink },
  multiline: { minHeight: 110, paddingVertical: space.m, lineHeight: 23 },
  picker: { flexDirection: 'row', alignItems: 'center', paddingRight: 0 },
  pickerHit: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.s },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, maxWidth: '100%', paddingVertical: space.s, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  segments: { flexDirection: 'row', borderRadius: 24, padding: 4, gap: 2 },
  segment: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minHeight: 40, paddingHorizontal: 4, paddingVertical: 4, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60, paddingVertical: space.s },
  switchIcon: { width: 40, height: 40, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center' },
  switch: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.knob },
  caption: { paddingHorizontal: space.s },
  step: { flex: 1, height: 48, borderRadius: radius.s, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  weekday: { flex: 1, textAlign: 'center' },
  day: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  dayInner: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
}));
