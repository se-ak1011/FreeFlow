import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, useLook, type IconName } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { tick } from '@/lib/haptics';
import { colors, type Area } from '@/theme';

export const unstable_settings = { initialRouteName: 'home' };

const tabs: { area: Area; title: string; icon: IconName }[] = [
  { area: 'home', title: 'Our Home', icon: 'home' },
  { area: 'us', title: 'Us', icon: 'message-circle' },
  { area: 'money', title: 'Money', icon: 'credit-card' },
  { area: 'business', title: 'Business', icon: 'briefcase' },
  { area: 'me', title: 'Me', icon: 'lock' },
];

function TabIcon({ name, area, focused }: { name: IconName; area: Area; focused: boolean }) {
  const accent = useLook().accents[area];
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => { on.set(withSpring(focused ? 1 : 0, { duration: 450, dampingRatio: 0.6 })); }, [focused, on]);
  const pill = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scaleX: 0.5 + 0.5 * on.value }] }));
  return (
    <View style={styles.icon}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: accent.soft, borderRadius: 16 }, pill]} />
      <Icon name={name} size={21} color={focused ? accent.strong : colors.muted} />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { accents, lettering } = useLook();
  const { settings } = useCouple();
  return (
    <Tabs screenListeners={{ tabPress: tick }} screenOptions={{
      headerShown: false,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelPosition: 'below-icon',
      // The space on the right is for the quick note button.
      tabBarStyle: { height: 66 + insets.bottom, paddingTop: 6, paddingRight: 68, backgroundColor: colors.surface, borderTopWidth: 0 },
      tabBarLabelStyle: { fontFamily: lettering.strong, fontSize: (width < 360 ? 9.5 : 11) * lettering.bodyScale, marginTop: 2 },
      tabBarAllowFontScaling: false,
      tabBarItemStyle: { paddingHorizontal: 0 },
      tabBarIconStyle: { width: 48, height: 32 },
    }}>
      {tabs.map(({ area, title, icon }) => (
        <Tabs.Screen key={area} name={area} options={{
          title: area === 'home' && width < 360 ? 'Home' : title,
          tabBarActiveTintColor: accents[area].strong,
          tabBarIcon: ({ focused }) => <TabIcon name={icon} area={area} focused={focused} />,
          // Business is an extra that people switch on in their settings.
          ...(area === 'business' && !settings.business && { href: null }),
        }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({ icon: { width: 48, height: 32, alignItems: 'center', justifyContent: 'center' } });
