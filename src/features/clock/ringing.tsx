import { useEffect } from 'react';
import { Modal, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { success } from '@/lib/haptics';
import { space } from '@/theme';
import { clockTime, minute, moreTime, snoozeFor, type Ring } from './clock';
import { ringAgain, stopRing, useNow, useRings } from './store';

/** What rings while the app is open, on top of whatever page that is. The sound comes from the phone. */
export function Ringing() {
  const ring = useRings()[0] as Ring | undefined;
  const now = useNow(false);
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  if (!ring) return null;
  return (
    <Modal animationType="fade" onRequestClose={() => {}}>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xl, padding: space.xl, paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl, backgroundColor: accent.page }}>
        <View style={{ alignItems: 'center', gap: space.m }} accessibilityLiveRegion="assertive">
          <Pulse key={ring.id} />
          <T kind="title" size={52} accessibilityRole="none">{ring.kind === 'alarm' ? clockTime(now) : 'Time’s up'}</T>
          <T kind="heading" style={{ textAlign: 'center' }}>{ring.title}</T>
        </View>
        <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', gap: space.m }}>
          <Button label="Stop" icon="check" onPress={() => { success(); void stopRing(ring.id); }} />
          <Button kind="soft" label={ring.kind === 'alarm' ? `Snooze ${snoozeFor / minute} minutes` : `${moreTime / minute} more minutes`} onPress={() => void ringAgain(ring.id)} />
        </View>
      </View>
    </Modal>
  );
}

/** Calm, not flashing. */
function Pulse() {
  const accent = useAccent();
  const size = useSharedValue(1);
  useEffect(() => { size.set(withRepeat(withSequence(withTiming(1.08, { duration: 900 }), withTiming(1, { duration: 900 })), -1)); }, [size]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Animated.View style={[{ width: 116, height: 116, borderRadius: 58, alignItems: 'center', justifyContent: 'center', backgroundColor: accent.soft }, style]}><Icon name="bell" size={46} color={accent.strong} /></Animated.View>;
}
