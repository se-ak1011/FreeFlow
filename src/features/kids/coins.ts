import type { Age } from './ages.ts';

/** The coins of the United Kingdom, in pence. */
export const coins = [1, 2, 5, 10, 20, 50, 100, 200] as const;
export type Coin = (typeof coins)[number];
export const coinName = (coin: number) => (coin < 100 ? `${coin}p` : coin % 100 ? `£${(coin / 100).toFixed(2)}` : `£${coin / 100}`);
export const spoken = (pence: number) => (pence === 100 ? 'one pound' : pence === 200 ? 'two pounds' : pence === 1 ? 'one penny' : pence > 100 ? `${Math.floor(pence / 100)} pound${pence < 200 ? '' : 's'}${pence % 100 ? ` ${pence % 100}` : ''}` : `${pence} pence`);

type Random = () => number;
const pick = <V,>(from: readonly V[], random: Random) => from[Math.floor(random() * from.length)];
function shuffle<V>(from: readonly V[], random: Random): V[] {
  const list = [...from];
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

export interface FindRound { coin: Coin; options: Coin[] }
/** Three coins, one of them asked for. Not the one of last time. */
export function findRound(last?: Coin, random: Random = Math.random): FindRound {
  const coin = pick(coins.filter((c) => c !== last), random);
  return { coin, options: shuffle([coin, ...shuffle(coins.filter((c) => c !== coin), random).slice(0, 2)], random) };
}

export const goods = [
  { name: 'an apple', face: '🍎', price: 5 }, { name: 'a banana', face: '🍌', price: 4 }, { name: 'a carrot', face: '🥕', price: 3 }, { name: 'a balloon', face: '🎈', price: 6 },
  { name: 'a cookie', face: '🍪', price: 7 }, { name: 'a flower', face: '🌻', price: 8 }, { name: 'a teddy', face: '🧸', price: 10 }, { name: 'a ball', face: '⚽', price: 9 },
];
export type Good = (typeof goods)[number];
/** What a child can pay with, and how much things cost: small coins to count with first, pounds and pence for who is older. */
export const shops: Record<Age, { purse: Coin[]; price: (small: number) => number }> = {
  little: { purse: [1, 2, 5], price: (p) => p },
  reading: { purse: [1, 2, 5, 10, 20], price: (p) => p * 5 + (p % 3) },
  older: { purse: [5, 10, 20, 50, 100, 200], price: (p) => p * 45 + 5 * (p % 2) },
};
export function shopRound(last?: Good, age: Age = 'little', random: Random = Math.random): Good {
  const good = pick(goods.filter((g) => g.name !== last?.name), random);
  return { ...good, price: shops[age].price(good.price) };
}

export const rounds = 5;
