import { Image } from 'expo-image';
import { View } from 'react-native';
import { usePhoto } from '@/lib/photos';
import type { Business } from '@/lib/types';

/** What shows through a logo, whatever colours someone's app has. */
const behind = { light: '#FFFFFF', dark: '#16131D' };

/** The logo next to the name of a business. Nothing without one. `fresh` is one that isn't stored yet. */
export function Logo({ business, size, fresh }: { business: Pick<Business, 'logo_path' | 'logo_dark'>; size: number; fresh?: string }) {
  const stored = usePhoto('receipts', fresh ? null : business.logo_path);
  if (!fresh && !business.logo_path) return null;
  const inside = size - 2 * (size / 14) - 2;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 4.5, overflow: 'hidden', padding: size / 14, backgroundColor: business.logo_dark ? behind.dark : behind.light, borderWidth: 1, borderColor: '#8884' }}>
      <Image source={fresh ? { uri: fresh } : stored} style={{ width: inside, height: inside, borderRadius: size / 7 }} contentFit="contain" aria-hidden />
    </View>
  );
}
