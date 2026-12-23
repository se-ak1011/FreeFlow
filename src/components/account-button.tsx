import { router } from 'expo-router';
import { Pressable } from 'react-native';
import { useCouple } from '@/features/account/session';
import { T, useAccent } from './ui';

export function AccountButton() {
  const { me } = useCouple();
  const accent = useAccent();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Account and partner" onPress={() => router.push('/account')}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: accent.soft, alignItems: 'center', justifyContent: 'center' }}>
      <T kind="label" color={accent.strong}>{me.display_name[0].toUpperCase()}</T>
    </Pressable>
  );
}
