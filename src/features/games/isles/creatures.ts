export type Kind = 'tide' | 'ember' | 'moss';
export type Species = 'bracken' | 'lampwing' | 'cobble' | 'nettle' | 'soot' | 'ripple' | 'keeper';
/** What a move does besides hitting. weak: the other one hits softer. shield: it takes less itself. bare: the other one takes more. sting: a little every turn. mend: it gets some strength back. */
export type Effect = 'weak' | 'shield' | 'bare' | 'sting' | 'mend';
export interface Move { name: string; says: string; power: number; kind: Kind | null; effect?: Effect }
export interface Creature { name: string; /** Once it has grown. */ grown: string; kind: Kind; hp: number; might: number; guard: number; quick: number; moves: Move[]; about: string }

/** From this level it knows its third move, and from this one it has grown. */
export const thirdAt = 5, grownAt = 8, highest = 12;
export const kindName: Record<Kind, string> = { tide: 'Tide', ember: 'Ember', moss: 'Moss' };
/** Water puts out embers, embers burn moss, moss drinks water. */
export const beats: Record<Kind, Kind> = { tide: 'ember', ember: 'moss', moss: 'tide' };

const m = (name: string, says: string, power: number, kind: Kind | null, effect?: Effect): Move => ({ name, says, power, kind, effect });
export const creatures: Record<Species, Creature> = {
  bracken: { name: 'Bracken', grown: 'Brackenhart', kind: 'moss', hp: 27, might: 1, guard: 1, quick: 6, about: 'Shy, until it knows you. Loves long grass and being talked to.',
    moves: [m('Leaf flick', 'strong', 9, 'moss'), m('Root hold', 'makes it softer', 5, 'moss', 'weak'), m('Acorn toss', 'fair to all', 10, null)] },
  nettle: { name: 'Nettle', grown: 'Bramble', kind: 'moss', hp: 29, might: 0.9, guard: 1.15, quick: 3, about: 'Prickly first, soft after. Collects small shiny things.',
    moves: [m('Needle rain', 'strong', 9, 'moss'), m('Sting', 'keeps stinging', 5, 'moss', 'sting'), m('Curl up', 'takes half', 0, null, 'shield')] },
  lampwing: { name: 'Lampwing', grown: 'Lanternwing', kind: 'ember', hp: 24, might: 1.05, guard: 0.9, quick: 8, about: 'Follows any light there is. Yours is its favourite.',
    moves: [m('Spark dust', 'strong', 9, 'ember'), m('Dazzle', 'leaves it open', 4, 'ember', 'bare'), m('Warm glow', 'strength back', 0, null, 'mend')] },
  soot: { name: 'Soot', grown: 'Smoulder', kind: 'ember', hp: 26, might: 1.1, guard: 0.95, quick: 7, about: 'Up all night, and not sorry about it. Very good at listening.',
    moves: [m('Cinder', 'strong', 9, 'ember'), m('Long stare', 'makes it softer', 4, null, 'weak'), m('Night swoop', 'fair to all', 10, null)] },
  cobble: { name: 'Cobble', grown: 'Boulder', kind: 'tide', hp: 34, might: 0.9, guard: 1.25, quick: 1, about: 'In no hurry, ever. Gets there all the same.',
    moves: [m('Splash', 'strong', 9, 'tide'), m('Shell up', 'takes half', 0, null, 'shield'), m('Roll over', 'heavy', 12, null)] },
  ripple: { name: 'Ripple', grown: 'Breaker', kind: 'tide', hp: 27, might: 1.15, guard: 0.95, quick: 9, about: 'Only comes when the water is quiet. Few have seen it.',
    moves: [m('Wave', 'strong', 10, 'tide'), m('Undertow', 'leaves it open', 5, 'tide', 'bare'), m('Calm water', 'strength back', 0, null, 'mend')] },
  keeper: { name: 'The Keeper', grown: 'The Keeper', kind: 'tide', hp: 125, might: 1.2, guard: 1.15, quick: 4, about: 'Its light went out long ago, and it’s been grumpy ever since.',
    moves: [m('Big wave', '', 9, 'tide'), m('Pinch', '', 9, null), m('Harden', '', 0, null, 'shield')] },
};
/** What the Keeper does once its lamp flickers. */
export const flicker: Move[] = [m('Hot lamp', '', 10, 'ember'), m('Pinch', '', 10, null), m('Flare', '', 5, 'ember', 'bare')];
/** Everyone who lives on Fern Island, in the order of the album. */
export const ferns: Species[] = ['bracken', 'lampwing', 'cobble', 'nettle', 'soot', 'ripple'];

export interface Friend { species: Species; level: number; xp: number; hp: number }
export const most = (f: { species: Species; level: number }) => Math.round(creatures[f.species].hp + f.level * 3.6);
export const nameOf = (f: { species: Species; level: number }) => creatures[f.species][f.level >= grownAt ? 'grown' : 'name'];
export const movesOf = (f: { species: Species; level: number }) => creatures[f.species].moves.slice(0, f.level >= thirdAt ? 3 : 2);
export const newFriend = (species: Species, level: number): Friend => ({ species, level, xp: 0, hp: most({ species, level }) });
export const toNext = (level: number) => 8 + 5 * level;
/** Learns from something it did. What is left over counts for the next level. */
export function learn(friend: Friend, xp: number): { friend: Friend; news: string[] } {
  let f = { ...friend, xp: friend.xp + xp };
  const news: string[] = [];
  while (f.level < highest && f.xp >= toNext(f.level)) {
    const before = most(f), old = nameOf(f);
    f = { ...f, xp: f.xp - toNext(f.level), level: f.level + 1 };
    // Being tired doesn't go away by it, or only what is new.
    if (f.hp > 0) f.hp += most(f) - before;
    news.push(`${old} is level ${f.level} now.`);
    if (f.level === thirdAt) news.push(`It learnt ${creatures[f.species].moves[2].name}.`);
    if (f.level === grownAt) news.push(`${old} has grown. It’s ${nameOf(f)} now!`);
  }
  return { friend: f.level >= highest ? { ...f, xp: 0 } : f, news };
}
