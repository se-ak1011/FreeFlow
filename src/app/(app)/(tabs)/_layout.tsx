import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabBar } from '@/components/tab-bar';
import { myTabs, tabs } from '@/components/tabs';
import { useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useDots } from '@/features/news/api';
import { BusinessChoice } from '@/features/business/choice';

export const unstable_settings = { initialRouteName: 'home' };

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { accents, tabs: place } = useLook();
  const { settings } = useCouple();
  const dots = useDots();
  const list = myTabs({ ...settings, order: settings.style.tabOrder });
  const atBottom = place === 'home' || place === 'all' || place === 'grouped';
  return (
    <BusinessChoice><Tabs tabBar={(props) => <TabBar {...props} list={list} dots={dots} />} screenOptions={{ headerShown: false, tabBarPosition: place === 'left' || place === 'right' ? place : 'bottom' }}>
      {tabs.map(({ area, title }) => (
        <Tabs.Screen key={area} name={area} options={{
          title,
          // Without a bar at the bottom, pages themselves stay clear of the phone's own buttons.
          sceneStyle: atBottom ? undefined : { paddingBottom: insets.bottom, backgroundColor: accents[area].page },
          ...(!list.some((t) => t.area === area) && { href: null }),
        }} />
      ))}
    </Tabs></BusinessChoice>
  );
}
