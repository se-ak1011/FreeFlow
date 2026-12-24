import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coinName, coins, findRound, goods, purse, shopRound, spoken } from './coins.ts';

test('the coin asked for is always there once, among three different ones, and changes each time', () => {
  let last = findRound().coin;
  for (let i = 0; i < 500; i++) {
    const { coin, options } = findRound(last);
    assert.equal(new Set(options).size, 3);
    assert.ok(options.includes(coin));
    assert.notEqual(coin, last);
    last = coin;
  }
});

test('everything in the shop can be paid with a few small coins', () => {
  for (const g of goods) {
    let [left, used] = [g.price, 0];
    for (const c of [...purse].sort((a, b) => b - a)) { used += Math.floor(left / c); left %= c; }
    assert.equal(left, 0, g.name);
    assert.ok(used <= 4, g.name);
  }
  for (let i = 0, last = shopRound(); i < 100; i++) { const next = shopRound(last); assert.notEqual(next, last); last = next; }
});

test('coins have a name to read and one to hear', () => {
  assert.deepEqual(coins.map(coinName), ['1p', '2p', '5p', '10p', '20p', '50p', '£1', '£2']);
  assert.equal(spoken(1), 'one penny');
  assert.equal(spoken(100), 'one pound');
  assert.equal(spoken(20), '20 pence');
});
