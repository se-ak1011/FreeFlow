import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Press } from '@/components/motion';
import { T, useAccent, useLook } from '@/components/ui';
import { success, tick } from '@/lib/haptics';
import { Finished, Tool, Tools, useBoard, useNew } from './parts';
import { useSaved } from './saved';
import { clashes, columnOf, finished, newSudoku, pencil, rowOf, rubOut, show, solved, together, write, type Sudoku } from './sudoku';

const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function SudokuGame() {
  const accent = useAccent();
  const { colors } = useLook();
  const [game, change] = useSaved<Sudoku>('sudoku', () => newSudoku('gentle'));
  const [at, setAt] = useState<number | null>(null);
  const [small, setSmall] = useState(false);
  const [before, setBefore] = useState<Sudoku[]>([]);
  const board = useBoard(9, 400);
  const start = useNew(game?.level ?? null, (level) => { setBefore([]); setAt(null); change(() => newSudoku(level)); });
  if (!game) return <ActivityIndicator color={accent.strong} accessibilityLabel="Loading" />;
  const cell = board / 9;
  const done = solved(game);
  const bad = clashes(game.values);
  const there = finished(game.values);
  const chosen = at === null ? 0 : game.values[at];
  const move = (next: Sudoku) => {
    if (next === game) return;
    setBefore((b) => [...b.slice(-60), game]);
    change(() => next);
    if (solved(next)) { setAt(null); success(); } else tick();
  };
  const help = () => { const next = show(game, at); if (next) { setAt(next.at); move(next.game); } };
  return (
    <>
      <View accessibilityLabel="Sudoku" style={{ alignSelf: 'center', width: board + 4, height: board + 4, flexDirection: 'row', flexWrap: 'wrap', borderWidth: 2, borderColor: accent.rim, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surface }}>
        {game.values.map((value, i) => {
          const picked = i === at, same = !picked && value > 0 && value === chosen, near = at !== null && !picked && together(i, at);
          const [r, c] = [rowOf(i), columnOf(i)];
          return (
            <Press key={i} accessibilityRole="button" accessibilityLabel={`Row ${r + 1}, column ${c + 1}, ${value || 'empty'}`} accessibilityState={{ selected: picked, disabled: done }} disabled={done} onPress={() => { tick(); setAt(picked ? null : i); }}
              style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center', borderColor: colors.line, borderRightWidth: c === 8 ? 0 : c % 3 === 2 ? 2 : 0.5, borderBottomWidth: r === 8 ? 0 : r % 3 === 2 ? 2 : 0.5,
                ...(c % 3 === 2 && c < 8 && { borderRightColor: accent.rim }), ...(r % 3 === 2 && r < 8 && { borderBottomColor: accent.rim }), backgroundColor: picked ? accent.fill : same ? accent.soft : near ? colors.line : undefined }}>
              {value ? <T allowFontScaling={false} strong={Boolean(game.given[i])} size={cell * 0.55} color={picked ? accent.on : bad.has(i) ? colors.danger : game.given[i] ? colors.ink : accent.strong} style={{ lineHeight: cell * 0.8 }}>{value}</T>
                : game.notes[i] ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: cell * 0.84 }}>
                    {digits.map((d) => <T key={d} allowFontScaling={false} size={cell * 0.24} color={picked ? accent.on : colors.muted} style={{ width: cell * 0.28, textAlign: 'center', lineHeight: cell * 0.28 }}>{game.notes[i] & (1 << d) ? d : ' '}</T>)}
                  </View>
                ) : null}
            </Press>
          );
        })}
      </View>
      {done ? <Finished title="Solved. Lovely." level={game.level} onNew={(level) => { setBefore([]); change(() => newSudoku(level)); }} /> : (
        <>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {digits.map((d) => {
              const all = there.includes(d);
              return (
                <Press key={d} accessibilityRole="button" accessibilityLabel={small ? `Small ${d}` : String(d)} disabled={at === null || all} accessibilityState={{ disabled: at === null || all }} onPress={() => move(small ? pencil(game, at!, d) : write(game, at!, d))}
                  style={{ flex: 1, height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: small ? colors.line : accent.rim, backgroundColor: colors.surface, opacity: all ? 0.25 : 1 }}>
                  <T allowFontScaling={false} strong size={small ? 16 : 24} color={accent.strong} style={{ lineHeight: 34 }}>{d}</T>
                </Press>
              );
            })}
          </View>
          <Tools>
            <Tool icon="edit-3" label="Small" on={small} onPress={() => setSmall(!small)} />
            <Tool icon="delete" label="Rub out" disabled={at === null} onPress={() => move(rubOut(game, at!))} />
            <Tool icon="corner-up-left" label="Undo" disabled={!before.length} onPress={() => { const last = before.at(-1)!; setBefore(before.slice(0, -1)); change(() => last); }} />
            <Tool icon="help-circle" label="Show one" onPress={help} />
            <Tool icon="refresh-cw" label="New" on={start.asking} onPress={start.ask} />
          </Tools>
          {start.levels}
        </>
      )}
    </>
  );
}
