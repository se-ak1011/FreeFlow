import type { Level } from '../chance.ts';
import type { Side } from './rules.ts';

/** The field is 1 wide and this high. */
export const deep = 1.3;
export const batWide = 0.25, ball = 0.022, edge = 0.05, goal = 7;
/** Side 0 is at the bottom. */
export interface Table { x: number; y: number; vx: number; vy: number; bats: [number, number]; points: [number, number]; /** Until the ball goes, in seconds. */ wait: number; hits: number }

export const newTable = (serve: Side = 0): Table => ({ x: 0.5, y: deep / 2, vx: serve ? 0.18 : -0.18, vy: serve ? -0.62 : 0.62, bats: [0.5, 0.5], points: [0, 0], wait: 0.9, hits: 0 });
/** How fast the bat of the phone is. */
export const swift: Record<Level, number> = { gentle: 0.32, medium: 0.55, tricky: 0.95 };

export function kept(x: number) {
  'worklet';
  return Math.min(1 - batWide / 2, Math.max(batWide / 2, x));
}

// Before what uses it: these also run where the picture is drawn, and there nothing is looked up later.
function newTableFor(to: number, hits: number): Table {
  'worklet';
  return { x: 0.5, y: deep / 2, vx: hits % 2 ? 0.2 : -0.2, vy: to ? -0.62 : 0.62, bats: [0.5, 0.5], points: [0, 0], wait: 0.9, hits: 0 };
}
/** A little later. `phone`: how fast the bat at the top moves by itself, or 0 if someone holds it. */
export function onward(t: Table, seconds: number, phone: number): Table {
  'worklet';
  if (t.points[0] >= goal || t.points[1] >= goal) return t;
  const bats: [number, number] = [t.bats[0], t.bats[1]];
  if (phone) {
    // It goes for the ball once that comes its way, and back to the middle after.
    const to = t.vy < 0 ? t.x : 0.5, far = to - bats[1], most = phone * seconds * (t.vy < 0 ? 1 : 0.5);
    bats[1] = kept(bats[1] + Math.max(-most, Math.min(most, far)));
  }
  if (t.wait > 0) return { ...t, bats, wait: t.wait - seconds };
  let { vx, vy, hits } = t;
  let x = t.x + vx * seconds;
  const y = t.y + vy * seconds;
  if (x < ball) { x = 2 * ball - x; vx = Math.abs(vx); } else if (x > 1 - ball) { x = 2 * (1 - ball) - x; vx = -Math.abs(vx); }
  const side = vy > 0 ? 0 : 1;
  const line = side ? edge + ball : deep - edge - ball;
  if ((side ? t.y >= line && y < line : t.y <= line && y > line) && Math.abs(x - bats[side]) <= batWide / 2 + ball) {
    hits++;
    // A little faster every time. Where it meets the bat says where it goes.
    const speed = Math.min(1.7, Math.hypot(vx, vy) * 1.045);
    const lean = Math.max(-0.8, Math.min(0.8, ((x - bats[side]) / (batWide / 2)) * 0.75 + (vx / speed) * 0.2));
    vx = speed * lean;
    vy = (side ? 1 : -1) * Math.sqrt(speed * speed - vx * vx);
    return { ...t, x, y: line, vx, vy, bats, hits };
  }
  if (y < -ball || y > deep + ball) {
    const to = y < 0 ? 0 : 1;
    const points: [number, number] = [t.points[0] + (to ? 0 : 1), t.points[1] + (to ? 1 : 0)];
    // Whoever missed it gets it next.
    const again = newTableFor(to ? 0 : 1, hits);
    return { ...again, bats, points };
  }
  return { ...t, x, y, vx, vy, bats, hits };
}
