import { useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Chips } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Card, Icon, T, useAccent, useLook, type IconName } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { levels, type Level } from './chance';

/** How wide a game can be: as wide as the page, but small enough to leave room for what is under it. */
export function useBoard(cells: number, under: number) {
  const { width, height } = useWindowDimensions();
  return Math.floor(Math.min(width - 2 * space.l, 460, Math.max(260, height - under)) / cells) * cells;
}

/** Something to do in a game, under the board. */
export function Tool({ icon, label, on, disabled, onPress }: { icon: IconName; label: string; on?: boolean; disabled?: boolean; onPress: () => void }) {
  const accent = useAccent();
  const { colors } = useLook();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected: on }} aria-pressed={on} disabled={disabled} onPress={() => { tick(); onPress(); }}
      style={{ flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 18, opacity: disabled ? 0.4 : 1, backgroundColor: on ? accent.soft : undefined }}>
      <Icon name={icon} size={19} color={accent.strong} />
      <T size={12} color={on ? accent.strong : colors.muted} numberOfLines={1}>{label}</T>
    </Press>
  );
}
export const Tools = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', gap: 4 }}>{children}</View>;

/** Asks how hard the next one should be. What someone picks starts at once. */
export function useNew(level: Level | null, onNew: (level: Level) => void) {
  const [asking, setAsking] = useState(false);
  const pick = (next: Level) => { setAsking(false); onNew(next); };
  return {
    asking,
    ask: () => (level ? setAsking((was) => !was) : pick('gentle')),
    levels: asking ? <Chips<Level | null> label="A new one. How hard?" options={levels} value={null} onChange={(next) => next && pick(next)} /> : null,
  };
}

/** When it is finished: a kind word, and another one for who wants it. */
export function Finished({ title, note, level, onNew }: { title: string; note?: string; level: Level | null; onNew: (level: Level) => void }) {
  return (
    <Card>
      <T kind="heading" accessibilityLiveRegion="polite">{title}</T>
      {note ? <T kind="small">{note}</T> : null}
      {level ? <Chips<Level | null> label="Another one?" options={levels} value={null} onChange={(next) => next && onNew(next)} /> : <Button label="Another one" onPress={() => onNew('gentle')} />}
    </Card>
  );
}
