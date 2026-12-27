import { View } from 'react-native';
import { useSettings } from '@/features/account/session';
import { useAccent } from './look';
import { Icon } from './ui';

/** What will need the paid plan, see docs/PLANS.md. Nothing is locked yet: these things only wear a tiny lock. */
export function usePremium() {
  const { settings } = useSettings();
  // Planning meals and adding to-dos with Flow come free with the energy card.
  return { flowPlans: !settings.energy, flowTasks: !settings.energy };
}

/** A tiny lock, in the corner of a tile or in a line. */
export function Lock({ corner, small, color, size = 11 }: { corner?: boolean; /** On a small tile it moves further into the corner. */ small?: boolean; color?: string; size?: number }) {
  const accent = useAccent();
  return <View testID="lock" aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={corner && { position: 'absolute', top: small ? 5 : 9, right: small ? 6 : 10 }}><Icon name="lock" size={size} color={color ?? accent.strong} /></View>;
}
