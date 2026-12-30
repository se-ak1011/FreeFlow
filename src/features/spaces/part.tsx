import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent, type IconName } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';

/** A part of what opens over Home, with its name above it. */
export function Part({ icon, title, note, page, action, children }: { icon: IconName; title: string; note?: string; /** Everything about it. */ page?: Href; action?: ReactNode; children: ReactNode }) {
  const accent = useAccent();
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <Press accessibilityRole={page ? 'button' : 'none'} accessibilityLabel={page ? `Open ${title.toLowerCase()}` : undefined} disabled={!page} onPress={() => { tick(); router.push(page!); }} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44 }}>
          <Icon name={icon} size={18} color={accent.strong} />
          <T kind="heading" size={18} style={{ flex: 1 }}>{title}</T>
          {note ? <T kind="small" size={13}>{note}</T> : null}
          {page ? <Icon name="chevron-right" size={17} color={accent.strong} /> : null}
        </Press>
        {action}
      </View>
      {children}
    </View>
  );
}

/** What is less often needed is a page, one press away. */
export const Ways = ({ ways }: { ways: { icon: IconName; label: string; href: Href; premium?: boolean }[] }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
    {ways.map((w) => <Button key={w.label} small kind="soft" icon={w.icon} label={w.label} premium={w.premium} onPress={() => { tick(); router.push(w.href); }} />)}
  </View>
);
