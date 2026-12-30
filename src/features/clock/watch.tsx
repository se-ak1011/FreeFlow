import { T, IconButton } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { countUp, counted, timerName } from './clock';
import { firstTimer } from './dial';
import { clearWatch, pressTimer, pressWatch, useClock, useNow } from './store';

/** What a press on the clock does, wherever there is one: it counts, or pauses what is running. */
export function useClockPress() {
  const { timers, watch } = useClock();
  const timer = firstTimer(timers);
  // What someone started last is what they look at: a count hides the timers, which still ring.
  const press = () => {
    tick();
    if (watch || !timer) void pressWatch();
    else void pressTimer(timer.id);
  };
  const says = watch ? (watch.since ? 'Pause the count' : 'Go on counting') : !timer ? 'Start counting' : `${timer.ends === null ? 'Go on with' : 'Pause'} ${timerName(timer)}`;
  return { press, says, watch: watch ?? null };
}

/** How long it has been counting, by the second. */
export function Counted({ size, color }: { size: number; color?: string }) {
  const { watch } = useClock();
  const now = useNow(Boolean(watch?.since));
  if (!watch) return null;
  const text = countUp(counted(watch, now));
  return <T testID="count" strong size={text.length > 5 ? size * 0.78 : size} color={color} allowFontScaling={false} numberOfLines={1} accessibilityRole="timer" accessibilityLabel={`${text}${watch.since ? '' : ', paused'}`} style={watch.since ? undefined : { opacity: 0.55 }}>{text}</T>;
}

export const ClearCount = () => <IconButton name="x" label="Clear the count" onPress={() => { tick(); void clearWatch(); }} />;
