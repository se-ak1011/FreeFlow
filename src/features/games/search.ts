import { shuffled, type Chance, type Level } from './chance.ts';

export const width = 10;
export interface Search { level: Level; theme: string; letters: string; words: { word: string; at: number[]; found: boolean }[] }

/** Words of three to eight letters. Nothing that could hurt on a hard day. */
export const themes: Record<string, string[]> = {
  'In the kitchen': ['KETTLE', 'SPOON', 'TOAST', 'BUTTER', 'TEAPOT', 'PLATE', 'WHISK', 'OVEN', 'FORK', 'APRON', 'LADLE', 'MUG', 'SIEVE', 'BOWL'],
  'In the garden': ['TULIP', 'SPADE', 'HEDGE', 'ROSE', 'BEE', 'DAISY', 'POND', 'GRASS', 'TREE', 'IVY', 'WORM', 'FERN', 'SHED', 'LAVENDER'],
  'By the sea': ['SHELL', 'WAVE', 'SAND', 'BOAT', 'GULL', 'CRAB', 'TIDE', 'PEBBLE', 'ANCHOR', 'HARBOUR', 'SEAWEED', 'PIER', 'DUNE', 'SAIL'],
  Animals: ['OTTER', 'BADGER', 'FOX', 'HEDGEHOG', 'OWL', 'RABBIT', 'SEAL', 'HORSE', 'MOLE', 'SWAN', 'PUFFIN', 'DEER', 'OCTOPUS', 'ROBIN'],
  Weather: ['SUNNY', 'BREEZE', 'CLOUD', 'RAINBOW', 'FROST', 'MIST', 'SNOW', 'DRIZZLE', 'HAIL', 'THUNDER', 'GALE', 'WARM', 'SHOWER', 'ICE'],
  Music: ['PIANO', 'VIOLIN', 'DRUM', 'FLUTE', 'SONG', 'CHORUS', 'TEMPO', 'GUITAR', 'HARP', 'CELLO', 'NOTE', 'TRUMPET', 'BASS', 'CHOIR'],
  Colours: ['TEAL', 'SCARLET', 'INDIGO', 'AMBER', 'OLIVE', 'CORAL', 'NAVY', 'IVORY', 'LILAC', 'MAGENTA', 'GOLD', 'RUST', 'MINT', 'PEACH'],
  Baking: ['FLOUR', 'SUGAR', 'SCONE', 'CAKE', 'YEAST', 'PASTRY', 'ICING', 'TART', 'DOUGH', 'VANILLA', 'CRUMB', 'BISCUIT', 'TIN', 'PIE'],
  Space: ['PLANET', 'COMET', 'MOON', 'ORBIT', 'ROCKET', 'STAR', 'SATURN', 'MARS', 'GALAXY', 'VENUS', 'ECLIPSE', 'SUN', 'NEBULA', 'JUPITER'],
  Cosy: ['BLANKET', 'CANDLE', 'SOCKS', 'COCOA', 'PILLOW', 'BOOK', 'FIRE', 'JUMPER', 'SLIPPERS', 'SOFA', 'TEA', 'LAMP', 'QUILT', 'NAP'],
};
const straight = [[0, 1], [1, 0]], slanted = [[1, 1], [-1, 1]], back = [[0, -1], [-1, 0], [-1, -1], [1, -1]];
const ways: Record<Level, number[][]> = { gentle: straight, medium: [...straight, ...slanted], tricky: [...straight, ...slanted, ...back] };
const count: Record<Level, number> = { gentle: 6, medium: 8, tricky: 9 };

/** The cells from one to another in a straight or slanted line, or none if they aren't on one. */
export function line(from: number, to: number): number[] {
  const [r, c] = [Math.floor(from / width), from % width], [down, right] = [Math.floor(to / width) - r, (to % width) - c];
  if (down && right && Math.abs(down) !== Math.abs(right)) return [];
  const long = Math.max(Math.abs(down), Math.abs(right));
  return Array.from({ length: long + 1 }, (_, i) => (r + Math.sign(down) * i) * width + c + Math.sign(right) * i);
}

export function newSearch(level: Level, last?: string, chance: Chance = Math.random): Search {
  const theme = shuffled(Object.keys(themes).filter((t) => t !== last), chance)[0];
  for (;;) {
    const letters: string[] = Array(width * width).fill('');
    const words: Search['words'] = [];
    for (const word of shuffled(themes[theme], chance).slice(0, count[level]).sort((a, b) => b.length - a.length)) {
      const spots = shuffled(letters.flatMap((_, from) => ways[level].flatMap(([down, right]) => {
        const row = Math.floor(from / width) + down * (word.length - 1), column = (from % width) + right * (word.length - 1);
        return row < 0 || row >= width || column < 0 || column >= width ? [] : [line(from, row * width + column)];
      })), chance);
      const at = spots.find((s) => s.every((cell, i) => !letters[cell] || letters[cell] === word[i]));
      if (!at) break;
      at.forEach((cell, i) => { letters[cell] = word[i]; });
      words.push({ word, at, found: false });
    }
    if (words.length < count[level]) continue;
    const filler = 'AABCDEEEFGHIIKLMNOOPRSTTUVWY';
    return { level, theme, letters: letters.map((l) => l || filler[Math.floor(chance() * filler.length)]).join(''), words };
  }
}
/** Marks what someone drew, if it is one of the words, from either end. Where the letters happen to stand twice, both are right. */
export function mark(game: Search, from: number, to: number): Search | null {
  const at = line(from, to);
  const said = at.map((i) => game.letters[i]).join(''), other = [...said].reverse().join('');
  const hit = game.words.find((w) => !w.found && (w.word === said || w.word === other));
  return hit ? { ...game, words: game.words.map((w) => (w === hit ? { ...w, at, found: true } : w)) } : null;
}
export const allFound = (game: Search) => game.words.every((w) => w.found);
