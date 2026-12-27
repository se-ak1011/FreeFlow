import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { T, useAccent } from '@/components/ui';
import type { Child } from '@/lib/types';
import { space } from '@/theme';
import { doing, start } from './scene';
import { KidPages } from './space';
import { useWatching } from './watching';

const frame = 5;
/** A child's space, small, as it is on their own screen right now. Nothing in it can be changed from here. */
export function Preview({ child, relationshipId }: { child: Child; relationshipId: string }) {
  const accent = useAccent();
  const { width, height } = useWindowDimensions();
  const live = useWatching(child.id);
  // While they aren't there, a parent can look around by themselves.
  const [own, setOwn] = useState(start);
  const [room, setRoom] = useState(0);
  const [tall, setTall] = useState(0);
  const scale = Math.max(0, room - frame * 2) / width;
  return (
    <View style={{ gap: space.m }}>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <View style={{ width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: accent.strong, backgroundColor: live ? accent.strong : 'transparent' }} />
        <T kind="small" style={{ flex: 1 }}>{live ? `Live: ${child.name} ${doing(live)}` : `${child.name} isn’t in there now. Tap a tile to look around.`}</T>
      </View>
      {/* As wide as the whole phone, and then made smaller, so that everything keeps its place. */}
      <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} accessibilityLabel={`What ${child.name} sees`} style={{ height: tall * scale + frame * 2, borderWidth: frame, borderColor: accent.soft, borderRadius: 30, overflow: 'hidden' }}>
        {room ? (
          <View onLayout={(e) => setTall(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, top: 0, width, minHeight: height * 0.8, transform: [{ scale }], transformOrigin: 'top left' }}>
            <KidPages child={child} childId={child.id} relationshipId={relationshipId} scene={live ?? own} onScene={live ? null : setOwn} preview />
          </View>
        ) : null}
      </View>
    </View>
  );
}
