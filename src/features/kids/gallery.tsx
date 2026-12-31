import { Image } from 'expo-image';
import { useWindowDimensions, View } from 'react-native';
import { Press } from '@/components/motion';
import { Icon, T } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { usePhoto } from '@/lib/photos';
import type { KidItem } from '@/lib/types';
import { useKidItems } from './api';
import { Pic } from './glyph';
import type { Glyph } from './glyphs';
import { faint, useRoom } from './honeycomb';
import { useKid } from './kid';
import { Word } from './letters';
import { Film, Tile } from './parts';
import { Middle, type Log } from './rounds';
import { w } from './words';

/** Videos and photos the parents chose, and nothing else. */
export function Gallery({ kind, open, onOpen, log, onLeft, still }: { kind: KidItem['kind']; open: string | null; onOpen: (id: string | null) => void; /** Shows which video it is, without playing it. */ still?: boolean; log: Log; onLeft: (seconds: number | null) => void }) {
  const { height } = useWindowDimensions();
  const room = useRoom();
  const { colours } = useKid();
  const items = useKidItems();
  const list = (items.data ?? []).filter((i) => i.kind === kind && !i.about);
  const at = list.findIndex((i) => i.id === open);
  const item = list[at];
  if (item) {
    const size = Math.max(220, height - 270);
    const move = (by: number) => { tick(); onOpen(list[(at + by + list.length) % list.length].id); };
    return (
      <View style={{ gap: 16, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch' }}>{kind === 'video' ? still ? <View style={{ height: size, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colours.cell }}><Icon name="play-circle" size={90} color={colours.c[2]} /></View> : <Film key={item.id} path={item.path} height={size} onLeft={onLeft} onEnd={() => log('video', item.title || 'A video')} /> : <Photo path={item.path} height={size} fit="contain" />}</View>
        {item.title ? <T strong size={21} color={colours.ink} numberOfLines={2} style={{ textAlign: 'center' }}>{item.title}</T> : null}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {list.length > 1 ? <Round glyph="back" label="Previous" onPress={() => move(-1)} /> : null}
          <Round glyph={kind} label="All" onPress={() => onOpen(null)} />
          {list.length > 1 ? <Round glyph="next" label="Next" onPress={() => move(1)} /> : null}
        </View>
      </View>
    );
  }
  if (!list.length) return <Middle><Pic name={kind} size={70} color={colours.soft} /><Word words={items.isPending ? w('One moment…', 'Un momento…') : w('Nothing here yet', 'Todavía no hay nada')} size={24} align="center" /></Middle>;
  const across = room.width > 700 ? 4 : 2;
  const each = (room.width - (across - 1) * 14) / across;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignSelf: 'center', width: room.width }}>
      {list.map((i, n) => (
        <Tile key={i.id} label={i.title || (kind === 'video' ? `Video ${n + 1}` : `Photo ${n + 1}`)} color={colours.cell} width={each} height={170} onPress={() => { tick(); onOpen(i.id); }}>
          {kind === 'video' ? <><Icon name="play-circle" size={56} color={colours.c[2]} />{i.title ? <T strong color={colours.ink} numberOfLines={2} style={{ textAlign: 'center' }}>{i.title}</T> : null}</> : <View style={{ position: 'absolute', inset: 0 }}><Photo path={i.path} height={170} fit="cover" /></View>}
        </Tile>
      ))}
    </View>
  );
}

function Round({ glyph, label, onPress }: { glyph: Glyph; label: string; onPress: () => void }) {
  const { colours } = useKid();
  return <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: colours.cell, borderWidth: 1.5, borderColor: faint(colours.c[2], 0.6), alignItems: 'center', justifyContent: 'center' }}><Pic name={glyph} size={29} color={colours.c[2]} /></Press>;
}

function Photo({ path, height, fit }: { path: string; height: number; fit: 'contain' | 'cover' }) {
  const source = usePhoto('kids', path);
  return <Image source={source} style={{ width: '100%', height, borderRadius: 24 }} contentFit={fit} />;
}
