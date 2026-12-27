import { StyleSheet, View } from 'react-native';
import type { Placed } from '@/lib/types';
import { space } from '@/theme';
import { rows } from './arrange';
import { useTint } from './look';
import { cardSpaces, cardTones } from './templates';

/** A page as little blocks. */
export function PageDrawing({ cards }: { cards: Placed[] }) {
  const block = (c: Placed) => <Block key={c.id} card={c} />;
  return (
    <View style={styles.drawing}>
      {rows(cards, (c) => Boolean(c.wide || c.chart)).map((row, i) => ('wide' in row ? block(row.wide) : (
        <View key={i} style={{ flexDirection: 'row', gap: 3 }}>
          <View style={{ flex: 1, gap: 3 }}>{row.left.map(block)}</View>
          <View style={{ flex: 1, gap: 3 }}>{row.right.map(block)}</View>
        </View>
      )))}
    </View>
  );
}

const Block = ({ card }: { card: Placed }) => (
  <View style={{ height: card.folded ? 5 : card.chart ? 22 : 14, borderRadius: card.folded ? 2.5 : 4, backgroundColor: useTint()(cardTones[card.id], card.tone, cardSpaces[card.id] ?? card.id).strong, opacity: card.folded ? 0.45 : 0.75 }} />
);

const styles = StyleSheet.create({ drawing: { alignSelf: 'stretch', marginHorizontal: space.s, gap: 3, height: 78, overflow: 'hidden' } });
