import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Press } from '@/components/motion';
import { Icon, T, useAccent, useLook } from '@/components/ui';
import { success, tick } from '@/lib/haptics';
import { answerOf, cellsOf, check, clueOf, full, newCrossword, right, size, type, wordAt, type Crossword } from './crossword';
import { Finished, Tool, Tools, useBoard, useNew } from './parts';
import { useSaved } from './saved';

const keys = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

export function CrosswordGame() {
  const accent = useAccent();
  const { colors } = useLook();
  const [game, change] = useSaved<Crossword>('crossword', () => newCrossword());
  const [place, setPlace] = useState<{ word: number; cell: number } | null>(null);
  const board = useBoard(size, 440);
  const begin = () => { setPlace(null); change((g) => newCrossword(g.seen)); };
  const start = useNew(null, begin);
  if (!game) return <ActivityIndicator color={accent.strong} accessibilityLabel="Loading" />;
  const cell = board / size;
  const answer = answerOf(game.words);
  const done = right(game);
  // In the middle, however much of the square its words need.
  const used = [...answer].flatMap((l, i) => (l === ' ' ? [] : [i]));
  const columns = used.map((i) => i % size), top = Math.floor(used[0] / size), rows = Math.floor(used.at(-1)! / size) - top + 1;
  const aside = (size - 1 - Math.min(...columns) - Math.max(...columns)) / 2;
  const here = place && game.words[place.word] ? place : { word: 0, cell: game.words[0].at };
  const word = game.words[here.word];
  const lit = done ? [] : cellsOf(word);
  const go = (n: number, letters = game.letters) => {
    const next = (n + game.words.length) % game.words.length, at = cellsOf(game.words[next]);
    setPlace({ word: next, cell: at.find((c) => letters[c] === ' ') ?? at[0] });
  };
  const press = (at: number) => {
    tick();
    const other = wordAt(game, at, at === here.cell ? !word.down : word.down);
    setPlace({ word: other, cell: at });
  };
  const put = (letter: string, at = here.cell) => {
    const next = type(game, at, letter);
    change(() => next);
    if (right(next)) { success(); return; }
    tick();
    const [i, to] = [lit.indexOf(at), lit];
    if (letter === ' ') return;
    if (i < to.length - 1) { setPlace({ ...here, cell: to[i + 1] }); return; }
    // At the end of a word, on to the next that isn't full yet.
    const order = game.words.map((_, n) => (here.word + n) % game.words.length);
    const open = order.find((n) => cellsOf(game.words[n]).some((c) => next.letters[c] === ' '));
    if (open !== undefined) go(open, next.letters);
  };
  const back = () => {
    if (game.letters[here.cell] !== ' ') { put(' '); return; }
    const i = lit.indexOf(here.cell);
    if (i > 0) { put(' ', lit[i - 1]); setPlace({ ...here, cell: lit[i - 1] }); }
  };
  const show = () => {
    const wrong = (c: number) => game.letters[c] !== answer[c];
    const at = wrong(here.cell) ? here.cell : lit.find(wrong) ?? [...answer].findIndex((l, i) => l !== ' ' && wrong(i));
    put(answer[at], at);
  };
  const width = Math.min((board + 4) / 10, 46);
  return (
    <>
      <View accessibilityLabel="Crossword" style={{ alignSelf: 'center', width: board, height: rows * cell }}>
        {[...answer].map((l, i) => {
          if (l === ' ') return null;
          const on = !done && i === here.cell, near = !on && lit.includes(i), bad = game.wrong.includes(i);
          const number = game.words.find((w) => w.at === i)?.number;
          const [r, c] = [Math.floor(i / size), i % size];
          return (
            <Press key={i} testID="square" accessibilityRole="button" accessibilityLabel={`Row ${r + 1}, column ${c + 1}, ${game.letters[i] === ' ' ? 'empty' : game.letters[i]}${bad ? ', not right yet' : ''}`} accessibilityState={{ selected: on, disabled: done }} disabled={done} onPress={() => press(i)}
              style={{ position: 'absolute', left: (c + aside) * cell, top: (r - top) * cell, width: cell, height: cell, padding: 1 }}>
              <View style={{ flex: 1, borderRadius: 7, borderWidth: 1, borderColor: bad ? colors.danger : on || near ? accent.fill : accent.rim, backgroundColor: on ? accent.fill : near ? accent.soft : colors.surface, alignItems: 'center', justifyContent: 'center' }}>
                {number ? <T allowFontScaling={false} size={cell * 0.24} color={on ? accent.on : colors.muted} style={{ position: 'absolute', left: 3, top: 0, lineHeight: cell * 0.34 }}>{number}</T> : null}
                <T allowFontScaling={false} strong size={cell * 0.5} color={on ? accent.on : bad ? colors.danger : colors.ink} style={{ lineHeight: cell * 0.76 }}>{game.letters[i]}</T>
              </View>
            </Press>
          );
        })}
      </View>
      {done ? <Finished title="Every word. Well done." level={null} onNew={begin} /> : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 18, backgroundColor: accent.soft, minHeight: 56 }}>
            <Press accessibilityRole="button" accessibilityLabel="Clue before" onPress={() => { tick(); go(here.word - 1); }} style={{ width: 44, height: 56, alignItems: 'center', justifyContent: 'center' }}><Icon name="chevron-left" color={accent.strong} /></Press>
            <View style={{ flex: 1, paddingVertical: 4 }} accessibilityLiveRegion="polite">
              <T size={12} color={accent.strong} style={{ textAlign: 'center' }}>{`${word.number} ${word.down ? 'down' : 'across'}, ${word.word.length} letters`}</T>
              <T testID="clue" size={15} style={{ textAlign: 'center' }}>{clueOf(word)}</T>
            </View>
            <Press accessibilityRole="button" accessibilityLabel="Next clue" onPress={() => { tick(); go(here.word + 1); }} style={{ width: 44, height: 56, alignItems: 'center', justifyContent: 'center' }}><Icon name="chevron-right" color={accent.strong} /></Press>
          </View>
          {full(game) ? <T kind="small" style={{ textAlign: 'center' }}>So close. One or more letters aren’t right yet: Check shows which.</T> : null}
          <View style={{ gap: 5 }}>
            {keys.map((row, n) => (
              <View key={row} style={{ flexDirection: 'row', justifyContent: 'center' }}>
                {[...row].map((l) => <Key key={l} name={l} width={width} onPress={() => put(l)}><T allowFontScaling={false} strong size={18}>{l}</T></Key>)}
                {n === 2 ? <Key name="Rub out" width={width * 1.6} onPress={back}><Icon name="delete" size={19} /></Key> : null}
              </View>
            ))}
          </View>
          <Tools>
            <Tool icon="help-circle" label="Show a letter" onPress={show} />
            <Tool icon="check" label="Check" onPress={() => change(check)} />
            <Tool icon="refresh-cw" label="New" onPress={start.ask} />
          </Tools>
        </>
      )}
    </>
  );
}

function Key({ name, width, onPress, children }: { name: string; width: number; onPress: () => void; children: React.ReactNode }) {
  const { colors } = useLook();
  return (
    <Press accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={{ width, height: 46, padding: 2 }}>
      <View style={{ flex: 1, borderRadius: 9, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </Press>
  );
}
