/** Something small and nice while you wait. */
export interface Idea { text: string; /** Only for who has the energy. */ moves?: boolean; /** Goes with one of these hobbies or loves. */ fits?: RegExp; /** Of a puzzle. */ answer?: string; /** One of the games in here. */ game?: 'sudoku' | 'crossword' | 'words' | 'snake' }

/** To choose from in a profile. */
export const favourites = ['A puzzle', '10 push-ups', 'Dance to one song', 'Stretch a little', 'A few pages of a book', 'Doodle something', 'One round of a game', 'Listen to a podcast', 'Send someone a nice message', 'Tea in the good mug', 'Fresh air at the door', 'Do nothing at all'];

const riddles: Idea[] = [
  { text: 'What has to be broken before you can use it?', answer: 'An egg.' },
  { text: 'What gets wetter the more it dries?', answer: 'A towel.' },
  { text: 'I have cities but no houses, and rivers but no water. What am I?', answer: 'A map.' },
  { text: 'What can you hold in your left hand but not in your right?', answer: 'Your right elbow.' },
  { text: 'What goes up and never comes down?', answer: 'Your age.' },
  { text: 'The more you take, the more you leave behind. What are they?', answer: 'Footsteps.' },
  { text: 'What comes next: 1, 1, 2, 3, 5, 8?', answer: '13. Each number is the two before it added up.' },
  { text: 'What comes next: 2, 6, 12, 20, 30?', answer: '42. You add 4, then 6, 8, 10 and 12.' },
  { text: 'What comes next: O, T, T, F, F, S, S?', answer: 'E, for eight: one, two, three, four and so on.' },
  { text: 'You have a 3 litre jug and a 5 litre jug. How do you measure exactly 4 litres?', answer: 'Fill the 5 and pour it into the 3, so 2 stay in the 5. Empty the 3 and pour the 2 in. Fill the 5 again and top up the 3, which takes 1. That leaves 4.' },
  { text: 'A bat and a ball cost £1.10 together. The bat costs £1 more than the ball. What does the ball cost?', answer: '5p. The bat is £1.05, which is £1 more.' },
  { text: 'It takes 5 machines 5 minutes to make 5 cups. How long do 100 machines take for 100 cups?', answer: '5 minutes. Each machine makes one cup in 5 minutes.' },
];

const usual: Idea[] = [
  { text: 'Look out of the window until you’ve seen five nice things' }, { text: 'Drink a glass of water, slowly' }, { text: 'Pick the next film you want to see' }, { text: 'Look back at photos from this month' },
  { text: 'Send someone a message for no reason' }, { text: 'Draw the first thing you see, badly' }, { text: 'Think of three things you’d do with a free day' },
  { text: '10 push-ups, against the wall counts too', moves: true }, { text: 'Dance to one song', moves: true }, { text: 'Stand on one leg for a minute, then swap', moves: true },
  { text: 'Play your favourite song from ten years ago', fits: /music|sing|guitar|piano|drum|concert|dj/i }, { text: 'Make a playlist of five songs for tonight', fits: /music|sing|concert|dj|danc/i },
  { text: 'Read two pages', fits: /read|book|novel|comic|manga/i }, { text: 'One quick round of a game', fits: /gam|chess|xbox|playstation|nintendo|lego/i },
  { text: 'Sketch an idea you’ve had this week', fits: /draw|paint|design|art|craft|sew|knit|crochet/i }, { text: 'Take one good photo of something ordinary', fits: /photo|film|camera/i },
  { text: 'Check on a plant and give it a drink', fits: /garden|plant|flower/i }, { text: 'Look up a dish you’ve never made', fits: /cook|bak|food/i },
  { text: 'Plan the next walk or ride', fits: /walk|hik|cycl|bike|run/i }, { text: 'Learn how to say something in another language', fits: /travel|language/i }, { text: 'A cuddle or a game with your pet', fits: /dog|cat|pet|horse|rabbit/i },
];

const games: Idea[] = [{ text: 'A quick sudoku', game: 'sudoku' }, { text: 'One round of Snake', game: 'snake' }, { text: 'A few words of a crossword', game: 'crossword' }, { text: 'A word search', game: 'words' }];

/** With a game among them, after the first and then after every other one. */
export const withGames = (ideas: Idea[]) => ideas.flatMap((idea, i) => (i % 2 ? [idea] : [idea, games[(i / 2) % games.length]]));

/** What suits this person now: their own favourites first, then what goes with their hobbies, then the rest. Nothing that takes energy on a low day, whatever they chose. */
export function ideasFor(about: { breaks: string[]; hobbies: string; loves: string } | undefined, low: boolean): Idea[] {
  const likes = `${about?.hobbies ?? ''} ${about?.loves ?? ''}`;
  const chosen = about?.breaks ?? [];
  const own = chosen.filter((b) => !/puzzle|riddle/i.test(b)).map((text): Idea => ({ text, moves: /push-?ups?|sit-?ups?|squat|dance|plank|jump|work ?out|exercis|run\b/i.test(text) }));
  // Someone who asks for puzzles gets one every other time.
  const puzzles = chosen.length > own.length;
  const fitting = usual.filter((i) => i.fits?.test(likes));
  const all = own.length || puzzles ? [...own, ...fitting] : [...fitting, ...usual.filter((i) => !i.fits)];
  const fine = all.filter((i) => !low || !i.moves);
  const list = fine.length ? fine : usual.filter((i) => !i.fits && !i.moves);
  if (!puzzles) return own.length ? list : list.flatMap((idea, i) => (i % 3 === 2 ? [idea, riddles[(i * 5) % riddles.length]] : [idea]));
  return riddles.flatMap((r, i) => (own.length || fitting.length ? [r, list[i % list.length]] : [r]));
}

/** The next one, starting somewhere else every day so that it doesn't always begin the same. */
export const ideaAt = (ideas: Idea[], seed: number, turn: number) => ideas[(seed + turn) % ideas.length];
