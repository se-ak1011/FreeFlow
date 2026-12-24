import { View } from 'react-native';
import { urgencies, type Urgency } from '@/theme';
import { Icon, T, useAccent, useLook } from './ui';

export const useUrgency = () => {
  const { mode } = useLook();
  return (value: Urgency) => { const u = urgencies.find((o) => o.value === value)!; return { ...u, ...u[mode] }; };
};

/** How much something matters, in a colour, a sign and words. */
export function UrgencyTag({ value }: { value: Urgency }) {
  const { label, icon, strong, soft } = useUrgency()(value);
  return (
    <View accessible accessibilityLabel={`Tag: ${label}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: soft, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 4 }}>
      <Icon name={icon} size={13} color={strong} /><T kind="small" size={12.5} strong color={strong}>{label}</T>
    </View>
  );
}

/** Something you haven't seen yet. */
export function NewDot() {
  const accent = useAccent();
  return <View accessible accessibilityLabel="New" style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: accent.strong }} />;
}
