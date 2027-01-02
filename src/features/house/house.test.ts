import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { around, fit, outline, spot, type Glyphs, type Surface } from './letters.ts';
import { isErrand, roomFor } from './rooms.ts';
import { shelve } from './shelves.ts';

const glyphs: Glyphs = { a: [500, 'M 0 0 L 500 -500 Z'], b: [1000, 'M 0 0 Z'], e: [500, 'M 0 0 Z'], ' ': [250, ''], '…': [500, 'M 0 0 Z'] };
/** Twice as wide as high, the right side half as high as the left. */
const flat: Surface = { a: 2, n: 1, p: [0, 0, 200, 0, 0, 100, 200, 50] };
/** A page with a hill in the middle. */
const hill: Surface = { a: 1, n: 2, p: [0, 10, 50, 0, 100, 10, 0, 110, 50, 100, 100, 110] };
const near = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} is not ${b}`));

test('a spot on a surface is where that part of the picture is', () => {
  near(spot(flat, 0, 0), [0, 0]); near(spot(flat, 1, 1), [200, 50]); near(spot(flat, 0.5, 1), [100, 75]);
  near(spot(hill, 0.5, 0), [50, 0]); near(spot(hill, 0.25, 0), [25, 5]); near(spot(hill, 1, 0.5), [100, 60]);
  near(spot(flat, -0.5, 0), [-100, 0]);
});
test('letters follow the surface', () => {
  assert.equal(outline(flat, { text: 'a', x: 0, y: 1, size: 1 }, glyphs), 'M0.0 100.0 L50.0 43.8 Z');
  assert.equal(outline(flat, { text: 'a', x: 1, y: 0, size: 1, align: 'right' }, glyphs).slice(0, 5), 'M150.');
  assert.equal(outline(flat, { text: 'a', x: 0.5, y: 0, size: 1, align: 'middle' }, glyphs).slice(0, 4), 'M75.');
});
test('long words get smaller first, and then end in dots', () => {
  assert.deepEqual(fit('aaaa', 1, 2, glyphs), { text: 'aaaa', size: 1 });
  assert.deepEqual(fit('aaaaa', 1, 2, glyphs), { text: 'aaaaa', size: 0.8 });
  const cut = fit('aaaaaaaaaa', 1, 2, glyphs); assert.equal(cut.text, 'aaaa…'); assert.equal(cut.size, 0.78);
});
test('letters without a drawing lose their accent or are left out', () => {
  assert.equal(fit('é🍌 a', 1, 9, glyphs).text, 'e a'); assert.equal(fit('🍌', 1, 9, glyphs).text, '');
});
test('the real letters have what Spanish and money need', () => {
  const real = JSON.parse(readFileSync(new URL('./glyphs.json', import.meta.url), 'utf8')) as Glyphs;
  for (const c of 'áéíóúüñÁÉÍÓÚÑ¿¡£€…’&0123456789:') assert.ok(real[c], c);
});
test('every surface of the rooms is whole', () => {
  const { rooms, food } = JSON.parse(readFileSync(new URL('./scene.json', import.meta.url), 'utf8')) as { rooms: Record<string, Record<string, Surface>>; food: Record<string, [number, number]> };
  for (const [room, all] of Object.entries(rooms)) for (const [name, s] of Object.entries(all)) {
    assert.equal(s.p.length % (2 * (s.n + 1)), 0, `${room} ${name}`);
    const box = around(s); assert.ok(box.width > 10 && box.height > 10, `${room} ${name}`);
  }
  for (const name of ['page' + 'a', 'pageb', 'todos', 'fridge', 'cupboard', 'dinner']) assert.ok(rooms.kitchen[name], name);
  for (const [top, bottom] of Object.values(food)) assert.ok(top < bottom);
});
test('kinds get shelves of their own, closer together when there is much', () => {
  const some = (n: number) => Array.from({ length: n }, (_, i) => i);
  assert.deepEqual(shelve([{ label: 'A', items: some(3) }, { label: 'B', items: [] }, { label: 'C', items: some(6) }], 5), { each: 5, shelves: [{ label: 'A', items: some(3) }, { label: 'C', items: some(5) }, { label: 'C', items: [5] }] });
  assert.equal(shelve([{ label: 'A', items: some(33) }], 5).each, 7);
  const full = shelve([{ label: 'A', items: some(60) }], 5); assert.equal(full.shelves.length, 5); assert.equal(full.shelves.flatMap((s) => s.items).length, 60);
});
test('what someone goes out for, and where someone is', () => {
  for (const t of ['Post the jacket', 'Pick up the parcel', 'Chemist', 'Return the shoes']) assert.ok(isErrand(t), t);
  for (const t of ['Put a wash on', 'Call nan', 'Postpone the dentist', 'Hang the poster', 'Write the blog post']) assert.ok(!isErrand(t), t);
  assert.equal(roomFor('Making dinner'), 'kitchen'); assert.equal(roomFor('Walk in the park'), 'street'); assert.equal(roomFor('Bedtime'), 'kid'); assert.equal(roomFor('Invoices'), 'office');
});
