import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useColors, useLook } from '@/components/look';
import { Press } from '@/components/motion';
import { T, useAccent } from '@/components/ui';
import { tick } from '@/lib/haptics';
import type { FridgeItem, FridgePlace } from '@/lib/types';
import { Food } from './food';
import { levelWords } from './fridge';

/** The fridge with its door open, and the cupboard below it. */
export function FridgeView({ items, onOpen }: { items: FridgeItem[]; onOpen: (item: FridgeItem) => void }) {
  const { mode } = useLook();
  const colors = useColors();
  const accent = useAccent();
  const [width, setWidth] = useState(0);
  const at = (place: FridgePlace) => items.filter((i) => i.place === place);
  const dark = mode === 'dark';
  // Cool light from inside, in every palette: that is how one knows a fridge.
  const inside = dark ? { backgroundColor: '#141B26', backgroundImage: 'linear-gradient(180deg, #2A3850, #10151E)' } : { backgroundColor: '#EEF5FB', backgroundImage: 'linear-gradient(180deg, #FFFFFF, #E3EDF6)' };
  const glass = dark ? '#6F87A855' : '#8FA9C455';
  const shell = { borderColor: accent.strong };
  const door = at('door');
  const doorWidth = door.length ? Math.round(width * 0.27) : 0;
  const shelf = (place: FridgePlace, wide: number, least = 0) => <Shelves list={at(place)} width={wide} glass={glass} least={least} onOpen={onOpen} />;
  const cupboard = at('cupboard');
  return (
    <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ gap: 14 }}>
      {width ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
            <View style={{ width: width - doorWidth }}>
              <View style={[styles.body, inside, shell, doorWidth > 0 && { borderTopRightRadius: 4, borderBottomRightRadius: 4 }]}>
                <View aria-hidden style={[styles.lamp, { backgroundColor: dark ? '#DCEBFF' : '#FFF6D8' }]} />
                {at('freezer').length ? <Part label="Freezer" color={colors.muted}>{shelf('freezer', width - doorWidth - 20)}</Part> : null}
                <View style={at('freezer').length ? [styles.divide, { borderColor: accent.strong }] : null}>{shelf('shelf', width - doorWidth - 20, 2)}</View>
                {at('drawer').length ? (
                  <View style={[styles.drawer, { borderColor: glass, backgroundColor: dark ? '#7FA2CC1A' : '#FFFFFF99' }]}>
                    <View aria-hidden style={[styles.grip, { backgroundColor: glass }]} />
                    <Part label="Fruit and veg" color={colors.muted}>{shelf('drawer', width - doorWidth - 38)}</Part>
                  </View>
                ) : null}
              </View>
              <View aria-hidden style={styles.feet}>{[0, 1].map((i) => <View key={i} style={[styles.foot, { backgroundColor: accent.strong }]} />)}</View>
            </View>
            {doorWidth ? (
              <View style={[styles.door, inside, shell, { width: doorWidth - 3 }]}>{shelf('door', doorWidth - 19)}</View>
            ) : null}
          </View>
          {cupboard.length ? (
            <View style={[styles.cupboard, { borderColor: '#A9764A', backgroundColor: dark ? '#2A1D14' : '#F7EADB' }]}>
              <Part label="Cupboard" color={colors.muted}><Shelves list={cupboard} width={width - 30} glass="#A9764A" least={0} onOpen={onOpen} /></Part>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const Part = ({ label, color, children }: { label: string; color: string; children: ReactNode }) => (
  <View><T kind="small" size={11.5} color={color}>{label}</T>{children}</View>
);

/** As many next to each other as fit, each row on a shelf of its own. */
function Shelves({ list, width, glass, least, onOpen }: { list: FridgeItem[]; width: number; glass: string; least: number; onOpen: (item: FridgeItem) => void }) {
  const each = Math.max(1, Math.floor(width / 62));
  const rows = Array.from({ length: Math.max(least, Math.ceil(list.length / each)) }, (_, i) => list.slice(i * each, (i + 1) * each));
  const wide = Math.floor(width / each);
  return (
    <View style={{ gap: 6 }}>
      {rows.map((row, i) => (
        <View key={i} style={{ minHeight: row.length ? undefined : 40 }}>
          <View style={[styles.row, { flex: 1 }]}>
            {row.map((item) => (
              <Press key={item.id} accessibilityRole="button" accessibilityLabel={`${item.name}: ${levelWords(item.level)}`} onPress={() => { tick(); onOpen(item); }} style={{ width: wide, alignItems: 'center' }}>
                <Food picture={item.picture} level={item.level} size={Math.min(50, wide - 8)} />
              </Press>
            ))}
          </View>
          <View aria-hidden style={[styles.glass, { backgroundColor: glass }]} />
          <View aria-hidden style={{ flexDirection: 'row' }}>
            {row.map((item) => <T key={item.id} kind="small" size={11} numberOfLines={2} style={{ width: wide, textAlign: 'center', paddingHorizontal: 1, opacity: item.level ? 1 : 0.75 }}>{item.name}</T>)}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, borderWidth: 3, borderRadius: 18, padding: 7, paddingTop: 12, gap: 8 },
  lamp: { position: 'absolute', top: 3, alignSelf: 'center', width: 54, height: 5, borderRadius: 3, boxShadow: '0 4px 22px 6px rgba(190, 220, 255, 0.45)' },
  divide: { borderTopWidth: 3, marginHorizontal: -7, paddingHorizontal: 7, paddingTop: 8 },
  drawer: { borderWidth: 1.5, borderRadius: 10, padding: 6, paddingTop: 9, marginTop: 2 },
  grip: { position: 'absolute', top: 4, alignSelf: 'center', width: 44, height: 4, borderRadius: 2 },
  feet: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24 },
  foot: { width: 20, height: 6, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  door: { marginLeft: 3, marginBottom: 6, borderWidth: 3, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 18, borderBottomRightRadius: 18, padding: 5, paddingTop: 14 },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  glass: { height: 3, borderRadius: 2 },
  cupboard: { borderWidth: 3, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
});
