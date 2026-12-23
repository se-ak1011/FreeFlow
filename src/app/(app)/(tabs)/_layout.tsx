import Feather from '@expo/vector-icons/Feather';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { accents, colors, fonts } from '@/theme';

export const unstable_settings = { initialRouteName: 'home' };

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelPosition: 'below-icon',
      tabBarStyle: { height: 60 + insets.bottom, paddingTop: 4, backgroundColor: colors.surface, borderTopColor: colors.line },
      tabBarLabelStyle: { fontFamily: fonts.strong, fontSize: 12 },
    }}>
      <Tabs.Screen name="home" options={{
        title: 'Our Home', tabBarActiveTintColor: accents.home.strong,
        tabBarIcon: ({ color }) => <Feather name="home" size={22} color={color as string} />,
      }} />
      <Tabs.Screen name="us" options={{
        title: 'Us', tabBarActiveTintColor: accents.us.strong,
        tabBarIcon: ({ color }) => <Feather name="message-circle" size={22} color={color as string} />,
      }} />
      <Tabs.Screen name="me" options={{
        title: 'Me', tabBarActiveTintColor: accents.me.strong,
        tabBarIcon: ({ color }) => <Feather name="lock" size={22} color={color as string} />,
      }} />
    </Tabs>
  );
}
