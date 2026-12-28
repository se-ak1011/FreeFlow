import { View } from 'react-native';
import { Group, Segments } from '@/components/forms';
import { Button, Card, T } from '@/components/ui';
import { useSettings } from '@/features/account/session';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { Food } from './food';

const ways = [{ value: 'list', label: 'List' }, { value: 'fridge', label: 'Fridge' }] as const;

function useShop() {
  const { settings, change } = useSettings();
  return [settings.style.shop, (shop: 'list' | 'fridge') => void change({ style: { ...settings.style, shop } })] as const;
}

/** Above the shopping lists until someone has chosen, which is once. After that it is in Settings. */
export function FridgeOffer() {
  const [shop, choose] = useShop();
  if (shop) return null;
  return (
    <Card tint>
      <T kind="heading">See it as a fridge?</T>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>{([['milk', 100], ['cheese', 50], ['bananas', 0]] as const).map(([p, l]) => <Food key={p} picture={p} level={l} size={64} />)}</View>
      <T>If you think in pictures: a drawing of your own fridge, where food loses its colour as it runs out. Your shopping list stays underneath.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        <Button small label="Show me the fridge" onPress={() => { tick(); choose('fridge'); }} />
        <Button small kind="soft" label="Just the list" onPress={() => { tick(); choose('list'); }} />
      </View>
      <T kind="small">You can change this any time behind the three lines at the top of a page.</T>
    </Card>
  );
}

/** In Settings. */
export function ShopChoice() {
  const [shop, choose] = useShop();
  return <Group title="Shopping" note="Your own choice. It only changes your own phone."><Segments name="Shopping as a list or a fridge" options={ways} value={shop ?? 'list'} onChange={choose} /></Group>;
}
