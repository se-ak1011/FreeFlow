import type { Chance } from '../chance.ts';
import { beats, creatures, flicker, learn, most, movesOf, nameOf, type Effect, type Friend, type Kind, type Move, type Species } from './creatures.ts';

/** How long something lasts, in turns. */
type Marks = Partial<Record<Exclude<Effect, 'mend'>, number>>;
export interface Foe { species: Species; level: number; hp: number }
/** One thing after the other, so that it can be followed. */
export interface Beat { text: string; /** How strong they are after it. */ mine: number; foe: number; /** Who was hit. */ hit?: 'mine' | 'foe'; /** Which of mine and of theirs is there. */ me: number; them: number }
export interface Battle {
  with: 'wild' | 'watcher' | 'keeper'; foes: Foe[]; them: number; me: number; mine: Marks; theirs: Marks; beats: Beat[];
  /** friend: it came along. */
  over: 'won' | 'lost' | 'friend' | 'left' | null;
  /** Mine who took part. */ seen: number[];
}
export type Choice = { do: 'move'; move: number } | { do: 'swap'; to: number } | { do: 'berry' } | { do: 'light' } | { do: 'leave' };

export const kindOf = (b: Battle, foe = b.foes[b.them]): Kind => (foe.species === 'keeper' && foe.hp <= most(foe) / 2 ? 'ember' : creatures[foe.species].kind);
const foeMoves = (foe: Foe): Move[] => (foe.species === 'keeper' && foe.hp <= most(foe) / 2 ? flicker : foe.species === 'keeper' ? creatures.keeper.moves : movesOf(foe));
/** How well a move does against this kind. */
export const suits = (kind: Kind | null, against: Kind) => (!kind ? 1 : beats[kind] === against ? 1.5 : beats[against] === kind ? 0.65 : 1);
/** How likely it is to take the light. */
export const trust = (b: Battle) => { const foe = b.foes[b.them]; return Math.min(0.95, 0.12 + 0.75 * (1 - foe.hp / most(foe)) + (b.theirs.weak || b.theirs.bare || b.theirs.sting ? 0.12 : 0)); };

export function newBattle(kind: Battle['with'], foes: { species: Species; level: number }[], team: Friend[], hello: string): Battle {
  const me = Math.max(0, team.findIndex((f) => f.hp > 0));
  const all = foes.map((f) => ({ ...f, hp: most(f) }));
  return { with: kind, foes: all, them: 0, me, mine: {}, theirs: {}, over: null, seen: [me], beats: [{ text: hello, mine: team[me].hp, foe: all[0].hp, me, them: 0 }] };
}

/** One turn: what I choose, and what they do. */
export function fight(old: Battle, before: Friend[], choice: Choice, chance: Chance): { battle: Battle; team: Friend[] } {
  if (old.over) return { battle: old, team: before };
  let team = before.map((f) => ({ ...f }));
  const b: Battle = { ...old, foes: old.foes.map((f) => ({ ...f })), mine: { ...old.mine }, theirs: { ...old.theirs }, beats: [], seen: [...old.seen] };
  const foe = () => b.foes[b.them];
  const tell = (text: string, hit?: Beat['hit']) => b.beats.push({ text, mine: team[b.me].hp, foe: foe().hp, hit, me: b.me, them: b.them });
  const called = () => (b.with === 'wild' ? `The ${nameOf(foe())}` : nameOf(foe()));

  const act = (move: Move, mine: boolean) => {
    const [who, target] = mine ? [team[b.me], foe()] : [foe(), team[b.me]];
    const [own, others] = mine ? [b.mine, b.theirs] : [b.theirs, b.mine];
    const name = mine ? nameOf(who) : called();
    const against = mine ? kindOf(b) : creatures[target.species].kind;
    let text = `${name} uses ${move.name}.`;
    if (move.power) {
      const fit = suits(move.kind, against);
      const force = move.power * (1 + who.level * 0.11) * creatures[who.species].might * fit * (0.9 + chance() * 0.2)
        * (own.weak ? 0.65 : 1) * (others.shield ? 0.5 : 1) * (others.bare ? 1.35 : 1) / creatures[target.species].guard;
      const wasWhole = target.species === 'keeper' && target.hp > most(target) / 2;
      target.hp = Math.max(0, target.hp - Math.max(1, Math.round(force)));
      if (fit > 1) text += ' That hits hard!'; else if (fit < 1) text += ' It hardly minds.';
      if (move.effect && move.effect !== 'mend' && target.hp) others[move.effect] = move.effect === 'sting' ? 3 : 2;
      tell(text, mine ? 'foe' : 'mine');
      if (wasWhole && target.hp && target.hp <= most(target) / 2) tell('Its old lamp flickers, and starts to burn!');
    } else {
      if (move.effect === 'mend') who.hp = Math.min(most(who), who.hp + Math.round(most(who) * 0.35));
      // Longer by one, because this turn is over soon.
      else if (move.effect) own[move.effect] = 3;
      tell(`${text} ${move.effect === 'mend' ? 'It feels better.' : 'It’s well covered.'}`);
    }
  };
  /** Whether it is over, or the next one comes. */
  const settled = (): boolean => {
    if (foe().hp <= 0) {
      tell(b.with === 'wild' ? `${called()} is tired and runs off.` : b.with === 'keeper' ? 'The Keeper sits down, and sighs.' : `${called()} has had enough.`);
      const gain = 6 + foe().level * 3 + (b.with === 'wild' ? 0 : 10);
      reward(gain);
      if (b.them + 1 < b.foes.length) { b.them++; b.theirs = {}; tell(`${called()} comes forward.`); return true; }
      b.over = 'won';
      return true;
    }
    if (team[b.me].hp <= 0) {
      tell(`${nameOf(team[b.me])} is too tired to go on.`);
      const next = team.findIndex((f) => f.hp > 0);
      if (next < 0) { b.over = 'lost'; return true; }
      b.me = next; b.mine = {};
      if (!b.seen.includes(next)) b.seen.push(next);
      tell(`${nameOf(team[next])} jumps in.`);
      return true;
    }
    return false;
  };
  // Who was there learns the most, and the others from watching.
  const reward = (gain: number) => {
    const all: string[] = [];
    team = team.map((f, i) => { const { friend, news } = learn(f, b.seen.includes(i) ? gain : Math.round(gain * 0.6)); all.push(...news); return friend; });
    all.forEach((n) => tell(n));
  };
  const theirTurn = () => {
    const list = foeMoves(foe());
    const mine = creatures[team[b.me].species].kind;
    const good = list.map((m) => (m.power ? m.power * suits(m.kind, mine) : b.theirs.shield || (m.effect === 'mend' && foe().hp > most(foe()) * 0.6) ? 0 : 5));
    let at = chance() * good.reduce((x, y) => x + y, 0);
    act(list[Math.max(0, good.findIndex((g) => (at -= g) < 0))], false);
  };

  if (choice.do === 'leave') { b.over = 'left'; tell('You leave it in peace.'); return { battle: b, team }; }
  if (choice.do === 'move') {
    const move = movesOf(team[b.me])[choice.move];
    const first = creatures[team[b.me].species].quick >= creatures[foe().species].quick;
    for (const mine of first ? [true, false] : [false, true]) {
      if (mine) act(move, true); else theirTurn();
      if (settled()) return { battle: b, team };
    }
  } else {
    if (choice.do === 'swap') { b.me = choice.to; b.mine = {}; if (!b.seen.includes(choice.to)) b.seen.push(choice.to); tell(`${nameOf(team[choice.to])} takes over.`); }
    if (choice.do === 'berry') { const f = team[b.me]; f.hp = Math.min(most(f), f.hp + Math.round(most(f) * 0.6)); tell(`${nameOf(f)} eats a berry. Better!`); }
    if (choice.do === 'light') {
      if (chance() < trust(b)) {
        tell(`${called()} comes closer … and stays.`);
        reward(6 + foe().level * 3);
        b.over = 'friend';
        return { battle: b, team };
      }
      tell(foe().hp > most(foe()) / 2 ? `${called()} looks at your light, but it’s far too lively.` : `${called()} nearly came. Try again!`);
    }
    theirTurn();
    if (settled()) return { battle: b, team };
  }
  // What stings, and what wears off.
  for (const mine of [true, false]) {
    const [marks, who] = mine ? [b.mine, team[b.me]] : [b.theirs, foe()];
    if (marks.sting) { who.hp = Math.max(0, who.hp - Math.max(2, Math.round(most(who) * 0.07))); tell(`It still stings${mine ? `, says ${nameOf(who)}` : ''}.`, mine ? 'mine' : 'foe'); if (settled()) return { battle: b, team }; }
    for (const key of Object.keys(marks) as (keyof Marks)[]) if (!--marks[key]!) delete marks[key];
  }
  return { battle: b, team };
}
