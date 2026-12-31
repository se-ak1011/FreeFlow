import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seeded, type Level } from '../chance.ts';
import { ask, fish, rankOf, type Fish } from './fish.ts';
import { replay, type Side } from './rules.ts';

const table = (a: number[], b: number[], pond: number[]): Fish => ({ ...fish.start, pond, hands: [a, b] });

test('go fish: whoever gets a card goes again, and else it is the other one', () => {
  const s = table([0, 1, 8], [2, 12], [20, 30, 40]);
  const got = fish.play(s, 0);
  assert.deepEqual([got.hands, got.turn, got.log[0].got], [[[0, 1, 2, 8], [12]], 0, 1]);
  const not = fish.play(got, 2);
  assert.deepEqual([not.hands[0].includes(40), not.turn, not.log[1].fished, not.shown], [true, 1, 40, [[0, 2], []]]);
  const lucky = fish.play(table([0, 8], [12], [3]), 0);
  assert.deepEqual([lucky.turn, lucky.log[0].lucky], [0, true]);
  assert.deepEqual([fish.fits!(s, 2), fish.fits!(s, 3)], [true, false]);
});
test('go fish: four are laid down, and an empty hand gets a new card', () => {
  const s = fish.play(table([0, 1, 2], [3], [50, 51]), 0);
  assert.deepEqual([s.books, s.hands, s.pond], [[[0], []], [[51], [50]], []]);
});
test('go fish always ends with all cards laid down, and the better phone wins more', () => {
  let lead = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const chance = seeded(seed), strong = (seed % 2) as Side, list = [seed];
    for (;;) {
      const { state, result, count } = replay(fish, list);
      assert.equal(count, list.length);
      const all = [...state.hands.flat(), ...state.pond!];
      assert.equal(all.length + 4 * state.books.flat().length, 52);
      if (result !== null) { assert.equal(state.books.flat().length, 13); lead += result === strong ? 1 : -1; break; }
      assert.ok(state.hands[state.turn].length && list.length < 400);
      const level: Level = state.turn === strong ? 'tricky' : 'gentle';
      const rank = ask(state, level, chance);
      assert.ok(state.hands[state.turn].some((c) => rankOf(c) === rank));
      list.push(rank);
    }
  }
  assert.ok(lead > 40, String(lead));
});
