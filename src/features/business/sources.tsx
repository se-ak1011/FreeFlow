import { Linking, View } from 'react-native';
import { T, useAccent } from '@/components/ui';
import { site } from '@/lib/links';
import type { Source } from '@/lib/types';

/** Where something was found, to read more. */
export function Sources({ list }: { list: Source[] }) {
  const accent = useAccent();
  if (!list.length) return null;
  return (
    <View>
      <T kind="small" size={12.5}>Where I found it</T>
      {list.filter((s) => s.url.startsWith('https://')).map((s) => (
        <T key={s.url} kind="small" size={13} strong color={accent.strong} numberOfLines={2} accessibilityRole="link" accessibilityLabel={`Open ${s.title || 'page'} at ${site(s.url)}`}
          style={{ textDecorationLine: 'underline', paddingVertical: 5 }} onPress={() => void Linking.openURL(s.url)}>{s.title ? `${s.title} (${site(s.url)})` : site(s.url)}</T>
      ))}
    </View>
  );
}
