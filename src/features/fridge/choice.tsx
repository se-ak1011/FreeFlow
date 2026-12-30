import { View } from 'react-native';
import { Group, Segments } from '@/components/forms';
import { Button, Card, T } from '@/components/ui';
import { useSettings } from '@/features/account/session';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { Food } from './food';

const ways = [{ value: 'list', label: 'List' }, { value: 'fridge', label: 'Fridge and cupboard' }] as const;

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
      <T kind="heading">See your kitchen instead?</T>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>{([['milk', 100], ['cheese', 50], ['bananas', 0]] as const).map(([p, l]) => <Food key={p} picture={p} level={l} size={64} />)}</View>
      <T>Tap what you have once. Your fridge and cupboard count down as you use things, and the shopping list fills itself.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        <Button small label="Fill my kitchen" onPress={() => { tick(); choose('fridge'); }} />
        <Button small kind="soft" label="Just the list" onPress={() => { tick(); choose('list'); }} />
      </View>
      <T kind="small">You can change this any time in Make it yours, under Personalised.</T>
    </Card>
  );
}

/** In Settings. */
export function ShopChoice() {
  const [shop, choose] = useShop();
  return <Group title="Shopping" note="Your own choice. It only changes your own phone."><Segments name="Shopping as a list or a fridge" options={ways} value={shop ?? 'list'} onChange={choose} /></Group>;
}
