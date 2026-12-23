import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, useLook, type IconName } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { BusinessChoice } from '@/features/business/choice';
import { tick } from '@/lib/haptics';
import { colors, type Area } from '@/theme';

export const unstable_settings = { initialRouteName: 'home' };

const tabs: { area: Area; title: string; icon: IconName }[] = [
  { area: 'home', title: 'Home', icon: 'grid' },
  { area: 'household', title: 'Household', icon: 'home' },
  { area: 'us', title: 'Us', icon: 'message-circle' },
  { area: 'money', title: 'Money', icon: 'credit-card' },
  { area: 'me', title: 'Me', icon: 'user' },
  { area: 'business', title: 'Business', icon: 'briefcase' },
  { area: 'tax', title: 'Tax pot', icon: 'percent' },
];

/** On the right, for the quick note button. */
const noteSpace = 68;

function TabIcon({ name, area, focused, width }: { name: IconName; area: Area; focused: boolean; width: number }) {
  const accent = useLook().accents[area];
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => { on.set(withSpring(focused ? 1 : 0, { duration: 450, dampingRatio: 0.6 })); }, [focused, on]);
  const pill = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scaleX: 0.5 + 0.5 * on.value }] }));
  return (
    <View style={[styles.icon, { width }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: accent.soft, borderRadius: 16 }, pill]} />
      <Icon name={name} size={21} color={focused ? accent.strong : colors.muted} />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { accents, lettering, textSize } = useLook();
  const { settings } = useCouple();
  // Some tabs are extras that people switch on or off in their settings.
  const visible = (area: Area) => (area === 'money' ? settings.money : area === 'business' || area === 'tax' ? settings.business : true);
  const each = (width - noteSpace) / tabs.filter((t) => visible(t.area)).length;
  const icon = Math.min(48, each);
  return (
    <BusinessChoice><Tabs screenListeners={{ tabPress: tick }} screenOptions={{
      headerShown: false,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelPosition: 'below-icon',
      tabBarStyle: { height: 66 + insets.bottom, paddingTop: 6, paddingRight: noteSpace, backgroundColor: colors.surface, borderTopWidth: 0 },
      // With every tab on a small phone there is only room for the icons.
      tabBarShowLabel: each >= 40,
      tabBarItemStyle: { paddingHorizontal: 0 },
      tabBarIconStyle: { width: icon, height: 32 },
    }}>
      {tabs.map(({ area, title, icon: name }) => (
        <Tabs.Screen key={area} name={area} options={{
          title,
          // Wider than its tab if need be: the neighbours have room to spare.
          tabBarLabel: ({ color }) => (
            <View style={{ width: each, alignItems: 'center', marginTop: 2 }}>
              <Text allowFontScaling={false} numberOfLines={1} style={{ width: each + 24, maxWidth: each + 24, textAlign: 'center', color, fontFamily: lettering.strong, fontSize: Math.min(11, each / 5) * (lettering.bodyScale / textSize) }}>{title}</Text>
            </View>
          ),
          tabBarActiveTintColor: accents[area].strong,
          tabBarIcon: ({ focused }) => <TabIcon name={name} area={area} focused={focused} width={icon} />,
          ...(!visible(area) && { href: null }),
        }} />
      ))}
    </Tabs></BusinessChoice>
  );
}

const styles = StyleSheet.create({ icon: { height: 32, alignItems: 'center', justifyContent: 'center' } });
