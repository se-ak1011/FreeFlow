import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { accents, colors, fonts, type Accent } from '@/theme';

export const unstable_settings = { initialRouteName: 'home' };

function TabIcon({ name, accent, focused }: { name: IconName; accent: Accent; focused: boolean }) {
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => { on.set(withSpring(focused ? 1 : 0, { duration: 450, dampingRatio: 0.6 })); }, [focused, on]);
  const pill = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scaleX: 0.5 + 0.5 * on.value }] }));
  return (
    <View style={styles.icon}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: accent.soft, borderRadius: 16 }, pill]} />
      <Icon name={name} size={22} color={focused ? accent.strong : colors.muted} />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs screenListeners={{ tabPress: tick }} screenOptions={{
      headerShown: false,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelPosition: 'below-icon',
      // The space on the right is for the quick note button.
      tabBarStyle: { height: 66 + insets.bottom, paddingTop: 6, paddingRight: 84, backgroundColor: colors.surface, borderTopWidth: 0 },
      tabBarLabelStyle: { fontFamily: fonts.strong, fontSize: 12, marginTop: 2 },
      tabBarIconStyle: { width: 60, height: 32 },
    }}>
      <Tabs.Screen name="home" options={{
        title: 'Our Home', tabBarActiveTintColor: accents.home.strong,
        tabBarIcon: ({ focused }) => <TabIcon name="home" accent={accents.home} focused={focused} />,
      }} />
      <Tabs.Screen name="us" options={{
        title: 'Us', tabBarActiveTintColor: accents.us.strong,
        tabBarIcon: ({ focused }) => <TabIcon name="message-circle" accent={accents.us} focused={focused} />,
      }} />
      <Tabs.Screen name="me" options={{
        title: 'Me', tabBarActiveTintColor: accents.me.strong,
        tabBarIcon: ({ focused }) => <TabIcon name="lock" accent={accents.me} focused={focused} />,
      }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({ icon: { width: 60, height: 32, alignItems: 'center', justifyContent: 'center' } });
