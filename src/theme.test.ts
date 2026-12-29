import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, difference, hueOf, luminance, makeLook, ownPalette, palettes, readOwn, settled, strengths, urgencies, type Paint } from './theme.ts';

const checkReadable = (palette: string) => {
  for (const mode of ['light', 'dark'] as const) {
    const look = makeLook({ palette, style: { mode } });
    const { surface, ink, muted, danger } = look.colors;
    const pairs = [
      ...Object.values(look.accents).flatMap((a) => [
        ...[a.soft, a.page, a.sheet, surface].flatMap((behind) => [[a.strong, behind], [ink, behind], [muted, behind]]),
        [a.on, a.fill], ['#FFFFFF', a.deep], [a.word, a.piece], [a.cell.word, a.cell.fill],
      ]),
      ...[...Object.values(look.tones)].flatMap((t: Paint) => [
        ...[t.soft, surface].flatMap((behind) => [[t.strong, behind], [muted, behind], [danger, behind]]),
        [t.on, t.fill],
      ]),
      ...look.people.map((p) => [p.text, p.background]),
    ];
    // Drawings are large, so less will do.
    for (const a of Object.values(look.accents)) assert.ok(contrast(a.mark, a.piece) >= 3 && contrast(a.cell.mark, a.cell.fill) >= 3, `${palette} ${mode}: ${a.area} drawing`);
    for (const [text, behind] of pairs) assert.ok(contrast(text, behind) >= 4.5, `${palette} ${mode}: ${text} on ${behind}: ${contrast(text, behind).toFixed(2)}`);
  }
};

test('urgency tags are readable on black and on light', () => {
  for (const u of urgencies) for (const mode of ['light', 'dark'] as const) {
    assert.ok(contrast(u[mode].strong, u[mode].soft) >= 4.5, `${u.value} ${mode}`);
    for (const p of palettes) assert.ok(contrast(u[mode].strong, p[mode].surface) >= 4.5, `${u.value} ${mode} on a card`);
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

test('whoever had an earlier palette starts afresh, with the shapes too, but keeps what is a need or a habit', () => {
  const style = { mode: 'light', header: 'waves', corners: 'extra', text: 'big', tabs: 'left' } as const;
  assert.deepEqual(settled('jewels', style), { palette: 'blacktie', style: { mode: 'light', text: 'big', tabs: 'left', migraine: true } });
  assert.deepEqual(settled('peach', style), { palette: 'peach', style });
  assert.deepEqual(settled('aubergine', style).palette, 'blacktie');
  assert.equal(makeLook({ palette: 'purple', style }).corner, makeLook().corner);
});

test('the same colours are the same object, because style sheets are kept by them', () => {
  assert.equal(makeLook({ palette: 'rose' }).colors, makeLook({ palette: 'rose', style: { text: 'big' } }).colors);
  assert.notEqual(makeLook({ palette: 'rose' }).colors, makeLook({ palette: 'blacktie' }).colors);
});

test('every space has a colour of its own', () => {
  const areas = ['household', 'calendar', 'us', 'money', 'me', 'kids', 'business', 'tax'] as const;
  for (const palette of [...palettes.map((p) => p.value), 'own:300,300,300,100', 'own:10,20,30,60']) for (const mode of ['dark', 'light'] as const) {
    const { accents } = makeLook({ palette, style: { mode } });
    for (const key of ['strong', 'rim'] as const) assert.equal(new Set(areas.map((a) => accents[a][key])).size, areas.length, `${palette} ${mode} ${key}`);
  }
});

test('the rings on the clock can be told apart in every palette', () => {
  const rings = ['me', 'us', 'household', 'business'] as const;
  for (const { value } of palettes) for (const mode of ['dark', 'light'] as const) {
    const { accents } = makeLook({ palette: value, style: { mode } });
    for (const [i, a] of rings.entries()) for (const b of rings.slice(i + 1)) {
      // Or by the line around them.
      const by = Math.max(difference(accents[a].piece, accents[b].piece), difference(accents[a].rim, accents[b].rim));
      // The fourth ring lies outside, and few have it.
      assert.ok(by >= (b === 'business' ? 0.04 : 0.08), `${value} ${mode}: ${a} and ${b} differ by ${by.toFixed(3)}`);
    }
    // The cells also have a name and a drawing.
    const all = Object.values(accents).filter((a) => a.area !== 'home');
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) assert.ok(Math.max(difference(a.piece, b.piece), difference(a.rim, b.rim)) >= 0.035, `${value} ${mode}: ${a.area} and ${b.area}: ${difference(a.piece, b.piece).toFixed(3)}`);
  }
});

test('migraine mode is greyish and still readable, in every palette', () => {
  for (const palette of [...palettes.map((p) => p.value), 'own:300,120,30,100']) for (const mode of ['dark', 'light'] as const) {
    const { colors, accents, calm } = makeLook({ palette, style: { mode, migraine: true } });
    const page = accents.home.page;
    assert.ok(calm);
    const [a, b, c] = [accents.me, accents.us, accents.household];
    const apart = (p: typeof a, q: typeof a) => Math.max(difference(p.piece, q.piece), difference(p.rim, q.rim));
    if (!palette.startsWith('own')) for (const by of [apart(a, b), apart(b, c), apart(a, c)]) assert.ok(by >= 0.04, `${palette} ${mode}: rings differ by ${by.toFixed(3)}`);
    for (const shade of [page, colors.surface, colors.ink]) assert.ok(luminance(shade) < 0.72 && luminance(shade) > 0.01, `${palette} ${mode}: ${shade}`);
    const by = contrast(colors.ink, page);
    assert.ok(by > 5.5 && by < 10.5, `${palette} ${mode}: ${by.toFixed(1)}`);
    assert.ok(contrast(colors.muted, colors.surface) >= 4.5 && contrast(accents.home.fill, accents.home.on) >= 4.5, `${palette} ${mode}`);
    for (const a of Object.values(accents)) assert.ok(contrast(a.word, a.piece) >= 4.5 && contrast(a.mark, a.piece) >= 3 && contrast(a.strong, colors.surface) >= 4.5, `${palette} ${mode} ${a.area}: ${[contrast(a.word, a.piece), contrast(a.mark, a.piece), contrast(a.strong, colors.surface)].map((n) => n.toFixed(1))}`);
  }
});

test('until someone chooses it is Black tie in Migraine mode, which they can switch off', () => {
  assert.equal(makeLook().calm, true);
  assert.deepEqual(makeLook(), makeLook({ palette: 'blacktie', style: { migraine: true } }));
  assert.equal(makeLook({ palette: 'purple', style: { migraine: false } }).calm, false);
  assert.equal(makeLook({ palette: 'confetti' }).calm, false);
});
