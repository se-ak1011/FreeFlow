/** Point on a circle, where 0 is the top and 1 a full turn clockwise. */
const at = (middle: number, r: number, turn: number) => {
  const angle = turn * 2 * Math.PI;
  return `${(middle + r * Math.sin(angle)).toFixed(2)} ${(middle - r * Math.cos(angle)).toFixed(2)}`;
};

/** Slice of a circle around (middle, middle), from one turn to another. */
export function wedge(middle: number, r: number, from: number, to: number): string {
  if (to - from >= 1) return `M${at(middle, r, 0)} A${r} ${r} 0 1 1 ${at(middle, r, 0.5)} A${r} ${r} 0 1 1 ${at(middle, r, 0)} Z`;
  return `M${middle} ${middle} L${at(middle, r, from)} A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${at(middle, r, to)} Z`;
}

/** Arc over the top half of a circle, from the left, over `share` (0 to 1) of the way to the right. */
export const arch = (middle: number, r: number, share: number) => `M${at(middle, r, 0.75)} A${r} ${r} 0 0 1 ${at(middle, r, 0.75 + share / 2)}`;

/** Where each value ends as a share of the total. */
export function shares(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  let sum = 0;
  return values.map((v) => (sum += v) / total);
}

/** Radius that makes the area grow with the value, so that twice as much also looks like twice as much. */
export const areaRadius = (value: number, max: number, largest: number) => Math.sqrt(value / Math.max(1, max)) * largest;
