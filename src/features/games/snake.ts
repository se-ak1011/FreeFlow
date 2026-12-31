import type { Chance } from './chance.ts';

/** How many cells wide and high. */
export const side = 15;
export type Way = 'up' | 'down' | 'left' | 'right';
export interface Snake {
  /** Its cells, the head first: row * side + column. */
  body: number[];
  way: Way;
  /** Turns that are still to come, so that two quick ones both count. */
  turns: Way[];
  food: number;
  over: boolean;
}
const steps: Record<Way, [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
const opposite: Record<Way, Way> = { up: 'down', down: 'up', left: 'right', right: 'left' };

function newFood(body: number[], chance: Chance) {
  const free = Array.from({ length: side * side }, (_, i) => i).filter((i) => !body.includes(i));
  return free.length ? free[Math.floor(chance() * free.length)] : -1;
}
export function newSnake(chance: Chance = Math.random): Snake {
  const middle = Math.floor(side / 2) * side + 5;
  const body = [middle, middle - 1, middle - 2];
  return { body, way: 'right', turns: [], food: newFood(body, chance), over: false };
}
export function turn(snake: Snake, way: Way): Snake {
  const last = snake.turns.at(-1) ?? snake.way;
  if (way === last || way === opposite[last] || snake.turns.length > 1) return snake;
  return { ...snake, turns: [...snake.turns, way] };
}
/** One step on. The edges are open: out on one side is in on the other. Only its own tail stops it. */
export function step(snake: Snake, chance: Chance = Math.random): Snake {
  if (snake.over) return snake;
  const [way = snake.way, ...turns] = snake.turns;
  const [down, right] = steps[way];
  const row = (Math.floor(snake.body[0] / side) + down + side) % side, column = ((snake.body[0] % side) + right + side) % side;
  const head = row * side + column;
  const eats = head === snake.food;
  const rest = eats ? snake.body : snake.body.slice(0, -1);
  if (rest.includes(head)) return { ...snake, way, turns: [], over: true };
  const body = [head, ...rest];
  const food = eats ? newFood(body, chance) : snake.food;
  return { body, way, turns, food, over: food < 0 };
}
/** Which way a finger went, once it is clear. */
export function swiped(x: number, y: number, least = 18): Way | null {
  if (Math.max(Math.abs(x), Math.abs(y)) < least) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
}
