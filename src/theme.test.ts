import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colors, hueOf, makeLook, ownPalette, palettes, readOwn, readyMade, strengths, styleOptions, turnHue } from './theme.ts';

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

const checkReadable = (palette: string) => {
  const look = makeLook({ palette });
  const pairs = [
    ...Object.values(look.accents).flatMap((a) => [[a.strong, a.soft], [a.strong, a.page], [a.strong, '#FFFFFF'], [colors.muted, a.page], [colors.muted, a.soft]]),
    ...Object.values(look.tones).flatMap((t) => [[t.strong, t.soft], [t.strong, '#FFFFFF'], [colors.muted, t.soft]]),
    ...look.people.map((p) => [p.text, p.background]),
  ];
  for (const [text, behind] of pairs) assert.ok(contrast(text, behind) >= 4.5, `${palette}: ${text} on ${behind}: ${contrast(text, behind).toFixed(2)}`);
};

for (const { value } of palettes) test(`text is readable in the ${value} palette`, () => checkReadable(value));

test('text is readable in any palette someone makes', () => {
  for (const { value: strength } of strengths) {
    for (let hue = 0; hue < 360; hue += 15) checkReadable(ownPalette({ hues: [hue, (hue + 120) % 360, (hue + 240) % 360], strength }));
  }
});

test('an own palette is short enough to store and comes back the same', () => {
  const recipe = { hues: [345, 330, 300] as [number, number, number], strength: 1.25 };
  assert.ok(ownPalette(recipe).length <= 30);
  assert.deepEqual(readOwn(ownPalette(recipe)), recipe);
  assert.equal(readOwn('purple'), null);
  assert.equal(readOwn('own:1,2'), null);
});

test('a colour code gives its hue, unless it is grey or not a code', () => {
  assert.equal(hueOf('#ff0000'), 29);
  assert.equal(hueOf('F00'), 29);
  assert.equal(hueOf('#808080'), null);
  assert.equal(hueOf('teal'), null);
});

test('names from a newer version fall back to the standard', () => {
  const unknown = makeLook({ palette: 'x', lettering: 'x', work_lettering: 'x', style: { corners: 'x', spacing: 'x', text: 'x', titles: 'x' } as never });
  assert.deepEqual(unknown, makeLook());
});

test('titles can have their own lettering', () => {
  const { lettering } = makeLook({ lettering: 'clean', style: { titles: 'notebook' } });
  assert.equal(lettering.heading, 'PatrickHand_400Regular');
  assert.equal(lettering.headingLine, 1.36);
  assert.equal(lettering.body, 'Inter_400Regular');
});

test('ready-made styles only use things that exist', () => {
  for (const r of readyMade) {
    assert.ok(palettes.some((p) => p.value === r.palette), r.label);
    const values = Object.entries(r.style).filter(([k]) => k !== 'titles');
    for (const [k, v] of values) assert.ok(styleOptions[k as keyof typeof styleOptions].some((o) => o.value === v), `${r.label} ${k}`);
  }
});
