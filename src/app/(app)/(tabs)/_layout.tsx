import Feather from '@expo/vector-icons/Feather';
import { Tabs } from 'expo-router/js-tabs';
import { accents, colors, fonts } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
      tabBarLabelStyle: { fontFamily: fonts.strong, fontSize: 12 },
      tabBarLabelPosition: 'below-icon',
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
