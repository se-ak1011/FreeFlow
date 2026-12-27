import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, hueOf, makeLook, ownPalette, palettes, plain, readOwn, readyMade, strengths, styleOptions, turnHue, urgencies, type Paint } from './theme.ts';

test('a full turn comes back to the same colour', () => {
  assert.equal(turnHue('#6C39BD', 0), '#6C39BD');
  assert.equal(turnHue('#6C39BD', 360), '#6C39BD');
});

const stops = (gradient?: string) => gradient?.match(/#[0-9A-F]{6}/g) ?? [];
const checkReadable = (palette: string) => {
  for (const mode of ['light', 'dark'] as const) {
    const look = makeLook({ palette, style: { mode } });
    const { surface, ink, muted, danger } = look.colors;
    const card = (p: Paint) => [p.soft, ...stops(p.glaze.backgroundImage)];
    const pairs = [
      ...Object.values(look.accents).flatMap((a) => [
        ...[...card(a), a.page, a.sheet, surface].flatMap((behind) => [[a.strong, behind], [ink, behind], [muted, behind]]),
        ...[a.fill, a.deep, ...stops(a.solid.backgroundImage)].map((behind) => ['#FFFFFF', behind]),
      ]),
      ...Object.values(look.tones).flatMap((t) => [
        ...[...card(t), surface].flatMap((behind) => [[t.strong, behind], [muted, behind], [danger, behind]]),
        ...[t.fill, ...stops(t.solid.backgroundImage)].map((behind) => ['#FFFFFF', behind]),
      ]),
      ...look.people.map((p) => [p.text, p.background]),
    ];
    for (const [text, behind] of pairs) assert.ok(contrast(text, behind) >= 4.5, `${palette} ${mode}: ${text} on ${behind}: ${contrast(text, behind).toFixed(2)}`);
  }
};

test('urgency tags are readable on black and on light', () => {
  for (const u of urgencies) for (const mode of ['light', 'dark'] as const) {
    assert.ok(contrast(u[mode].strong, u[mode].soft) >= 4.5, `${u.value} ${mode}`);
    assert.ok(contrast(u[mode].strong, plain[mode].surface) >= 4.5, `${u.value} ${mode} on a card`);
  }
});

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
  assert.deepEqual(JSON.stringify(unknown), JSON.stringify(makeLook()));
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

test('every space has a colour of its own, in every palette', () => {
  const areas = ['household', 'calendar', 'us', 'money', 'me', 'kids', 'business', 'tax'] as const;
  for (const palette of [...palettes.map((p) => p.value), 'own:300,300,300,100', 'own:10,20,30,60']) for (const mode of ['dark', 'light'] as const) {
    const { accents } = makeLook({ palette, style: { mode } });
    for (const key of ['fill', 'strong'] as const) assert.equal(new Set(areas.map((a) => accents[a][key])).size, areas.length, `${palette} ${mode} ${key}`);
  }
});
