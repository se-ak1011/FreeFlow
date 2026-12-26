import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coinName, coins, findRound, goods, shopRound, shops, spoken } from './coins.ts';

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

test('everything in each shop can be paid with a few coins', () => {
  for (const { purse, price } of Object.values(shops)) {
    for (const g of goods) {
      let [left, used] = [price(g.price), 0];
      for (const c of [...purse].sort((a, b) => b - a)) { used += Math.floor(left / c); left %= c; }
      assert.equal(left, 0, g.name);
      assert.ok(used <= 7, `${g.name} ${used}`);
    }
  }
  for (let i = 0, last = shopRound(); i < 100; i++) { const next = shopRound(last); assert.notEqual(next.name, last.name); last = next; }
});

test('coins have a name to read and one to hear', () => {
  assert.deepEqual(coins.map(coinName), ['1p', '2p', '5p', '10p', '20p', '50p', '£1', '£2']);
  assert.equal(spoken(1), 'one penny');
  assert.equal(spoken(100), 'one pound');
  assert.equal(spoken(20), '20 pence');
  assert.equal(coinName(225), '£2.25');
  assert.equal(spoken(225), '2 pounds 25');
});
