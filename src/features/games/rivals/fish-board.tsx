import { View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Press } from '@/components/motion';
import { Button, T, useAccent, useLook } from '@/components/ui';
import { tick } from '@/lib/haptics';
import type { BoardProps } from './boards';
import { called, rankOf, ranks, type Asked, type Fish } from './fish';
import { newSeed } from './plays';
import type { Side } from './rules';
import { useSides } from './sides';

const wide = 44, tall = 62, step = 15;
/** In a field of 20. */
const suits = [
  'M10 2c3.5 4 7.5 6.3 7.5 10 0 3-3.7 4.4-6.3 2.2.2 1.6.9 2.7 2 3.8H6.8c1.1-1.1 1.8-2.2 2-3.8C6.2 16.4 2.5 15 2.5 12 2.5 8.3 6.5 6 10 2z',
  'M10 17.5C5 13.5 2 10.7 2 7.3 2 4.9 3.8 3.2 6 3.2c1.7 0 3.1.9 4 2.4.9-1.5 2.3-2.4 4-2.4 2.2 0 4 1.7 4 4.1 0 3.4-3 6.2-8 10.2z',
  'M10 1.8L17 10l-7 8.2L3 10z',
  'M10 2.2a3.7 3.7 0 0 1 3.3 5.4 3.7 3.7 0 1 1-2 6.3c.2 1.7.8 2.9 1.9 4.1H6.8c1.1-1.2 1.7-2.4 1.9-4.1a3.7 3.7 0 1 1-2-6.3A3.7 3.7 0 0 1 10 2.2z',
];

function Faces({ cards }: { cards: number[] }) {
  const accent = useAccent();
  const { accents, colors, lettering } = useLook();
  return (
    <Svg pointerEvents="none" width={wide + (cards.length - 1) * step} height={tall}>
      {cards.map((c, i) => {
        const color = c % 4 === 1 || c % 4 === 2 ? accents.me.strong : colors.ink;
        return (
          <G key={c} transform={`translate(${i * step} 0)`}>
            <Rect x={0.75} y={0.75} width={wide - 1.5} height={tall - 1.5} rx={8} fill={colors.surface} stroke={accent.rim} strokeWidth={1.5} />
            <SvgText x={i < cards.length - 1 ? 9 : 14} y={21} fontSize={rankOf(c) === 9 ? 12.5 : 16} fontFamily={lettering.strong} fill={color} textAnchor="middle">{ranks[rankOf(c)]}</SvgText>
            <G transform={i < cards.length - 1 ? 'translate(4 27) scale(0.5)' : 'translate(17 31) scale(1.1)'}><Path d={suits[c % 4]} fill={color} /></G>
          </G>
        );
      })}
    </Svg>
  );
}
/** Cards from behind, close together when there are many. */
function Backs({ count, color, room }: { count: number; color: string; room: number }) {
  const { colors } = useLook();
  const [w, h] = [30, 42];
  const each = count > 1 ? Math.min(18, (room - w) / (count - 1)) : 0;
  return (
    <Svg pointerEvents="none" width={w + Math.max(0, count - 1) * each} height={h}>
      {Array.from({ length: count }, (_, i) => <G key={i} transform={`translate(${i * each} 0)`}><Rect x={0.75} y={0.75} width={w - 1.5} height={h - 1.5} rx={6} fill={colors.surface} stroke={color} strokeWidth={1.5} /><Path d="M15 14l6 7-6 7-6-7z" fill={color} fillOpacity={0.5} /></G>)}
    </Svg>
  );
}
function Books({ of, color, line, name }: { of: number[]; color: string; line: string; name: string }) {
  return of.length ? (
    <View accessible accessibilityLabel={`${name} laid down: ${of.map((r) => called[r]).join(', ')}`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
      {of.map((r) => <View key={r} style={{ minWidth: 25, height: 25, borderRadius: 8, paddingHorizontal: 4, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}><T strong size={13} color={line} allowFontScaling={false}>{ranks[r]}</T></View>)}
    </View>
  ) : null;
}

/** What happened, as the one with this phone may know it. */
export function told({ side, rank, got, fished, lucky, full }: Asked, me: Side, them: string): string {
  const mine = side === me;
  const what = called[rank];
  const asked = got ? (mine ? `${them} gave you ${got} of the ${what}.` : `${them} asked for ${what} and got ${got}.`)
    : lucky ? (mine ? `No ${what}, but you fished one!` : `${them} asked for ${what} and fished one.`)
      : mine ? `No ${what}.${fished < 0 ? '' : ` You fished ${rankOf(fished) === 0 || rankOf(fished) === 7 ? 'an' : 'a'} ${ranks[rankOf(fished)]}.`}` : `${them} asked for ${what} and ${fished < 0 ? 'got none' : 'went fishing'}.`;
  return [asked, ...full.map((r) => (mine ? `All four ${called[r]}!` : `They have all four ${called[r]}.`))].join(' ');
}

export function FishBoard({ state, me, can, over, onMove, size, names }: BoardProps<Fish>) {
  const sides = useSides();
  const { colors } = useLook();
  const accent = useAccent();
  const them: Side = me ? 0 : 1;
  const other = names[them] === 'Phone' ? 'The phone' : names[them];
  if (!state.pond) {
    return can ? (
      <View style={{ alignItems: 'center', gap: 14, paddingVertical: 20 }}>
        <Backs count={7} color={sides[0].fill} room={200} />
        <T style={{ textAlign: 'center' }}>Seven cards each, and the rest is the pond.</T>
        <Button icon="shuffle" label="Shuffle and deal" onPress={() => onMove(newSeed())} />
      </View>
    ) : <T style={{ textAlign: 'center', paddingVertical: 20 }}>{`${other} deals the cards.`}</T>;
  }
  const hand = state.hands[me];
  const held = [...new Set(hand.map(rankOf))];
  // Everything since I last asked, with that.
  const mineAt = state.log.findLastIndex((a) => a.side === me);
  const news = state.log.slice(Math.max(0, Math.min(mineAt < 0 ? 0 : mineAt, state.log.length - 1))).slice(-4);
  return (
    <View testID="board" style={{ width: Math.max(size, 300), alignSelf: 'center', gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View accessible accessibilityLabel={`${other}: ${state.hands[them].length} cards`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <Backs count={state.hands[them].length} color={sides[1].fill} room={150} /><T kind="small">{state.hands[them].length}</T>
        </View>
        <View accessible accessibilityLabel={`The pond: ${state.pond.length} cards`} style={{ alignItems: 'center', gap: 2 }}><Backs count={Math.min(4, Math.ceil(state.pond.length / 10))} color={accent.rim} room={40} /><T kind="small" size={12.5}>{state.pond.length ? `Pond ${state.pond.length}` : 'Pond empty'}</T></View>
      </View>
      <Books of={state.books[them]} color={sides[1].fill} line={sides[1].line} name={other} />
      <View testID="news" accessibilityLiveRegion="polite" style={{ minHeight: 84, justifyContent: 'center', gap: 4, borderRadius: 20, backgroundColor: accent.soft, paddingHorizontal: 16, paddingVertical: 12 }}>
        {news.length ? news.map((a, i) => <T key={state.log.length - news.length + i} size={15} strong={i === news.length - 1} color={i === news.length - 1 ? colors.ink : colors.muted}>{told(a, me, other)}</T>) : <T size={15}>{can ? 'What would you like to ask for?' : `${other} asks first.`}</T>}
      </View>
      <Books of={state.books[me]} color={sides[0].fill} line={sides[0].line} name="You" />
      {over ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
          {held.map((r) => {
            const cards = hand.filter((c) => rankOf(c) === r);
            return <Press key={r} accessibilityRole="button" accessibilityLabel={`Ask for ${called[r]}. You have ${cards.length}`} accessibilityState={{ disabled: !can }} disabled={!can} onPress={() => { tick(); onMove(r); }} style={{ opacity: can ? 1 : 0.55 }}><Faces cards={cards} /></Press>;
          })}
        </View>
      )}
    </View>
  );
}
