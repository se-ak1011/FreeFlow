import Constants from 'expo-constants';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useColors } from '@/components/look';
import { Button, Card, Icon, IconButton, T, useAccent } from '@/components/ui';
import { useLive } from '@/lib/data';
import { notify } from '@/lib/dialogs';
import { tick } from '@/lib/haptics';
import { run, supabase } from '@/lib/supabase';
import { isNewer, type Release } from './update';

const { built, variant } = (Constants.expoConfig?.extra ?? {}) as { built?: string | null; variant?: string };
// Put away until the app is opened afresh.
let later = false;

/** Says so on Home when there is a newer version, and leads to where it is. */
export function UpdateCard() {
  const colors = useColors();
  const accent = useAccent();
  const [away, setAway] = useState(later);
  const release = useLive(['release'], () => run(supabase.from('app_releases').select('app, made_at, link, news').eq('app', `${Platform.OS}-${variant}`).returns<Release[]>()), 30 * 60_000).data?.[0];
  if (away || !release || !isNewer(release, built)) return null;
  const ios = Platform.OS === 'ios';
  return (
    <Card style={{ padding: 14 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Icon name="download" size={22} color={accent.strong} />
        <View style={{ flex: 1 }}>
          <T kind="label">There’s a new version</T>
          {release.news ? <T kind="small">{release.news}</T> : null}
        </View>
        <IconButton name="x" label="Later" color={colors.muted} onPress={() => { later = true; setAway(true); }} />
      </View>
      <Button small kind="soft" label={ios ? 'Update in TestFlight' : 'Get the update'} onPress={() => { tick(); Linking.openURL(release.link).catch(() => notify(ios ? 'TestFlight didn’t open. Open it yourself and tap Update.' : 'The link didn’t open. Please try again.')); }} />
    </Card>
  );
}
