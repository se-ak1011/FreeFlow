import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colors, makeLook, palettes, turnHue } from './theme.ts';

const luminance = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('a full turn comes back to the same colour', () => {
  assert.equal(turnHue('#6C39BD', 0), '#6C39BD');
  assert.equal(turnHue('#6C39BD', 360), '#6C39BD');
});

for (const { value } of palettes) {
  test(`text is readable in the ${value} palette`, () => {
    const look = makeLook(value);
    const pairs = [
      ...Object.values(look.accents).flatMap((a) => [[a.strong, a.soft], [a.strong, a.page], [colors.muted, a.page], [colors.muted, a.soft]]),
      ...Object.values(look.tones).flatMap((t) => [[t.strong, t.soft], [t.strong, '#FFFFFF'], [colors.muted, t.soft]]),
      ...look.people.map((p) => [p.text, p.background]),
    ];
    for (const [text, behind] of pairs) assert.ok(contrast(text, behind) >= 4.5, `${text} on ${behind}: ${contrast(text, behind).toFixed(2)}`);
  });
}
