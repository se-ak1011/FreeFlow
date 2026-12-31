import { useState } from 'react';
import { ActivityIndicator, View, type GestureResponderEvent } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { T, useAccent, useLook } from '@/components/ui';
import { success, tick } from '@/lib/haptics';
import { Finished, Tool, Tools, useBoard, useNew } from './parts';
import { useSaved } from './saved';
import { allFound, line, mark, newSearch, width, type Search } from './search';

/** Draw over a word, or tap its first and last letter. */
export function WordsGame() {
  const accent = useAccent();
  const { colors } = useLook();
  const [game, change] = useSaved<Search>('words', () => newSearch('gentle'));
  const board = useBoard(width, 380);
  const cell = board / width;
  const [first, setFirst] = useState<number | null>(null);
  const [drawn, setDrawn] = useState<{ from: number; to: number } | null>(null);
  const start = useNew(game?.level ?? null, (level) => { setFirst(null); change((g) => newSearch(level, g.theme)); });
  if (!game) return <ActivityIndicator color={accent.strong} accessibilityLabel="Loading" />;
  const done = allFound(game);
  const cellAt = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    const limit = (n: number) => Math.min(width - 1, Math.max(0, Math.floor(n / cell)));
    return limit(y) * width + limit(x);
  };
  const end = (from: number, to: number) => {
    const next = mark(game, from, to);
    if (!next) return false;
    change(() => next);
    if (allFound(next)) success(); else tick();
    return true;
  };
  const letGo = () => {
    if (!drawn) return;
    const { from, to } = drawn;
    setDrawn(null);
    if (from !== to) { end(from, to); setFirst(null); return; }
    // A tap: the first letter, or the last one of what began before.
    if (first === null || first === from) { setFirst(first === from ? null : from); return; }
    setFirst(end(first, from) ? null : from);
  };
  const now = drawn && drawn.from !== drawn.to ? line(drawn.from, drawn.to) : drawn ? [drawn.from] : first !== null ? [first] : [];
  const middle = (i: number) => [(i % width + 0.5) * cell, (Math.floor(i / width) + 0.5) * cell];
  const stroke = (at: number[], color: string, opacity: number, key: string) => {
    const [x1, y1] = middle(at[0]), [x2, y2] = middle(at.at(-1)!);
    return <Line key={key} x1={x1} y1={y1} x2={x2 + 0.01} y2={y2} stroke={color} strokeOpacity={opacity} strokeWidth={cell * 0.78} strokeLinecap="round" />;
  };
  const inWord = new Set(game.words.flatMap((w) => (w.found ? w.at : [])));
  const show = () => {
    const left = game.words.find((w) => !w.found);
    if (left) setFirst(left.at[0]);
  };
  return (
    <>
      <T kind="heading">{game.theme}</T>
      <View testID="letters" accessible accessibilityLabel={`Letters: ${game.letters}`} style={{ alignSelf: 'center', width: board, height: board, borderRadius: 14, backgroundColor: colors.surface, cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object}
        onStartShouldSetResponder={() => !done} onMoveShouldSetResponder={() => !done} onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => { const at = cellAt(e); setDrawn({ from: at, to: at }); }}
        onResponderMove={(e) => { const to = cellAt(e); setDrawn((d) => (d && d.to !== to ? { ...d, to } : d)); }}
        onResponderRelease={letGo} onResponderTerminate={() => setDrawn(null)}>
        <View pointerEvents="none" style={{ width: board, height: board, borderWidth: 1, borderColor: accent.rim, borderRadius: 14, position: 'absolute' }} />
        <Svg pointerEvents="none" width={board} height={board} style={{ position: 'absolute' }}>
          {game.words.map((w) => (w.found ? stroke(w.at, accent.fill, 0.3, w.word) : null))}
          {now.length ? stroke(now, accent.fill, 0.55, 'now') : null}
        </Svg>
        <View pointerEvents="none" style={{ flexDirection: 'row', flexWrap: 'wrap', width: board }}>
          {[...game.letters].map((l, i) => (
            <View key={i} style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}>
              <T allowFontScaling={false} strong size={cell * 0.5} color={inWord.has(i) ? accent.strong : colors.ink} style={{ lineHeight: cell * 0.8 }}>{l}</T>
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16, rowGap: 6 }}>
        {game.words.map((w) => <T key={w.word} strong accessibilityLabel={`${w.word.toLowerCase()}${w.found ? ', found' : ''}`} color={w.found ? colors.muted : colors.ink} style={w.found ? { textDecorationLine: 'line-through' } : null}>{w.word}</T>)}
      </View>
      {done ? <Finished title="You found them all." level={game.level} onNew={(level) => { setFirst(null); change((g) => newSearch(level, g.theme)); }} /> : (
        <>
          <T kind="small" style={{ textAlign: 'center' }}>Draw over a word, or tap its first and last letter.</T>
          <Tools>
            <Tool icon="help-circle" label="Where does one start?" onPress={show} />
            <Tool icon="refresh-cw" label="New" on={start.asking} onPress={start.ask} />
          </Tools>
          {start.levels}
        </>
      )}
    </>
  );
}
