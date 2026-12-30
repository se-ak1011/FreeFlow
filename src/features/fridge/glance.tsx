import { View } from 'react-native';
import { Hint } from '@/components/board';
import { T } from '@/components/ui';
import { space } from '@/theme';
import { useFridge } from './api';
import { Food } from './food';
import { low } from './kitchen';

/** The fridge on a card: what is running out first, then what there is. */
export function FridgeGlance() {
  const all = useFridge();
  const items = [...(all.data ?? [])].sort((a, b) => a.level - b.level);
  const out = items.filter(low).length;
  if (all.data && !items.length) return <Hint>Tap what you have, and the shopping list fills itself.</Hint>;
  return (
    <>
      <View accessible accessibilityLabel={`Running out: ${items.filter(low).map((i) => i.name).join(', ') || 'nothing'}`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {items.slice(0, 8).map((i) => <Food key={i.id} picture={i.picture} level={i.level} size={36} />)}
      </View>
      <T kind="small" size={13}>{out ? `${out} running out` : 'Nothing is running out'}</T>
    </>
  );
}
