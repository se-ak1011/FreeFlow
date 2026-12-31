import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levels, seeded } from './chance.ts';
import { answerOf, cellsOf, check, full, newCrossword, right, size, type, wordAt } from './crossword.ts';
import { allFound, line, mark, newSearch, themes, width } from './search.ts';
import { newSnake, side, step, swiped, turn } from './snake.ts';
import { clashes, finished, newSudoku, pencil, rubOut, show, solved, waysToFinish, write } from './sudoku.ts';
import { clues } from './words.ts';

test('a sudoku has one answer, and as many numbers as its level says', () => {
  const left: Record<string, number> = {};
  for (const { value } of levels) for (let seed = 1; seed <= 6; seed++) {
    const game = newSudoku(value, seeded(seed));
    assert.equal(waysToFinish(game.given), 1);
    assert.equal(clashes(game.answer).size, 0);
    assert.ok(game.given.every((v, i) => !v || v === game.answer[i]));
    left[value] = game.given.filter(Boolean).length;
  }
  assert.ok(left.gentle > left.medium && left.medium > left.tricky, JSON.stringify(left));
  assert.notDeepEqual(newSudoku('gentle', seeded(1)).answer, newSudoku('gentle', seeded(2)).answer);
});

test('numbers and small numbers in a sudoku', () => {
  let game = newSudoku('gentle', seeded(3));
  const at = game.given.indexOf(0), digit = game.answer[at];
  const given = game.given.findIndex(Boolean);
  assert.equal(write(game, given, 5), game);
  const near = game.given.findIndex((v, i) => !v && i !== at && Math.floor(i / 9) === Math.floor(at / 9));
  game = pencil(pencil(game, near, digit), near, digit === 9 ? 1 : 9);
  game = write(game, at, digit);
  assert.equal(game.values[at], digit);
  assert.equal(game.notes[near], 1 << (digit === 9 ? 1 : 9), 'the small one next to it is rubbed out');
  assert.equal(write(game, at, digit).values[at], 0, 'again takes it out');
  assert.equal(rubOut(game, at).values[at], 0);
  // Asking for help all the way gives the answer, also after a mistake.
  game = write(rubOut(game, at), at, (digit % 9) + 1);
  assert.equal(show(game, null)!.at, at, 'a wrong one goes first');
  for (let next = show(game, null); next; next = show(game, null)) game = next.game;
  assert.ok(solved(game));
  assert.equal(finished(game.values).length, 9);
});

test('the snake grows, goes through the edges and only its own tail stops it', () => {
  const chance = seeded(4);
  let snake = { ...newSnake(chance), food: 0 };
  for (let i = 0; i < side; i++) snake = step(snake, chance);
  assert.equal(snake.over, false);
  assert.equal(snake.body[0], newSnake(chance).body[0], 'all the way round');
  assert.equal(turn(snake, 'left'), snake, 'not back into itself');
  snake = turn(turn(snake, 'up'), 'left');
  assert.deepEqual(snake.turns, ['up', 'left']);
  snake = step({ ...snake, food: snake.body[0] - side }, chance);
  assert.equal(snake.body.length, 4);
  assert.ok(!snake.body.includes(snake.food));
  snake = { ...snake, body: [16, 17, 32, 31, 30], way: 'left', turns: ['down'], food: 100 };
  assert.equal(step(snake, chance).over, true);
  // The end of the tail moves away in the same step.
  assert.equal(step({ ...snake, body: [16, 17, 32, 31] }, chance).over, false);
  assert.equal(swiped(5, 4), null);
  assert.equal(swiped(-30, 10), 'left');
  assert.equal(swiped(3, 40), 'down');
});

test('a word search holds all its words', () => {
  for (const words of Object.values(themes)) assert.ok(words.length >= 12 && words.every((w) => /^[A-Z]{3,8}$/.test(w)) && new Set(words).size === words.length);
  for (const { value } of levels) for (let seed = 1; seed <= 20; seed++) {
    let game = newSearch(value, 'Cosy', seeded(seed));
    assert.notEqual(game.theme, 'Cosy');
    assert.equal(game.letters.length, width * width);
    for (const w of game.words) {
      assert.equal(w.at.map((i) => game.letters[i]).join(''), w.word);
      game = mark(game, w.at.at(-1)!, w.at[0])!;
    }
    assert.ok(allFound(game));
    assert.equal(mark(game, 0, 5), null);
  }
  assert.deepEqual(line(0, 12), []);
  assert.deepEqual(line(22, 0), [22, 11, 0]);
});

test('a crossword has only words with a clue in it', () => {
  for (const [word, clue] of Object.entries(clues)) { assert.match(word, /^[A-Z]{3,8}$/); assert.ok(clue.length <= 52, clue); assert.ok(!clue.toUpperCase().split(/\W+/).includes(word), `${word} is in its own clue`); }
  for (let seed = 1; seed <= 40; seed++) {
    const { words } = newCrossword([], seeded(seed));
    assert.ok(words.length >= 7, `${words.length} words`);
    const answer = answerOf(words);
    for (const w of words) assert.equal(cellsOf(w).map((c) => answer[c]).join(''), w.word);
    // Everything that can be read, across and down, is one of them.
    const rows = Array.from({ length: size }, (_, r) => answer.slice(r * size, (r + 1) * size));
    const columns = Array.from({ length: size }, (_, c) => rows.map((r) => r[c]).join(''));
    const read = [...rows, ...columns].flatMap((l) => l.split(' ')).filter((w) => w.length > 1).sort();
    assert.deepEqual(read, words.map((w) => w.word).sort());
  }
});

test('filling in a crossword', () => {
  let game = newCrossword(['TEA'], seeded(5));
  assert.ok(game.seen.includes('TEA') && !game.words.some((w) => w.word === 'TEA'));
  const answer = answerOf(game.words), first = answer.search(/\S/);
  game = type(game, first, answer[first] === 'Q' ? 'X' : 'Q');
  game = check(game);
  assert.deepEqual(game.wrong, [first]);
  [...answer].forEach((l, i) => { if (l !== ' ') game = type(game, i, l); });
  assert.deepEqual(game.wrong, []);
  assert.ok(full(game) && right(game));
  assert.equal(wordAt(game, answer.indexOf(' '), true), -1);
});
