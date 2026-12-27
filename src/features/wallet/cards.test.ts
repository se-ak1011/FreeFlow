import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toSVG } from 'bwip-js/generic';
import { drawn, endOf, guessType, readEnd } from './cards.ts';

test('a typed number gets the bars it has on the card', () => {
  assert.equal(guessType('4006381333931'), 'ean13');
  assert.equal(guessType('4006381333932'), 'code128');
  assert.equal(guessType('96385074'), 'ean8');
  assert.equal(guessType('AB-12'), 'code128');
});
test('every kind of code can be drawn', () => {
  const samples: Record<string, string> = { ean13: '4006381333931', ean8: '96385074', upc_a: '036000291452', upc_e: '01234565', itf14: '15400141288763', codabar: 'A12345B' };
  for (const [type, bcid] of Object.entries(drawn)) assert.match(toSVG({ bcid, text: samples[type] ?? 'ABC123' }), /^<svg[^]*<path/, type);
});
test('the end of a card', () => {
  assert.equal(readEnd('3 5 31'), '2031-05-03');
  assert.equal(readEnd('3 May 2031'), '2031-05-03');
  assert.equal(readEnd('3 May'), null);
  const of = (kind: 'id' | 'health', expires_on: string | null) => endOf({ kind, expires_on }, '2027-01-01');
  assert.equal(of('id', null), null);
  assert.deepEqual(of('id', '2027-03-02'), { text: 'Runs out in 60 days', soon: true });
  assert.deepEqual(of('health', '2027-03-02'), { text: 'Runs out in 60 days', soon: false });
  assert.equal(of('id', '2027-01-01')?.text, 'Runs out today');
  assert.match(of('id', '2026-12-01')!.text, /^Ran out/);
  assert.match(of('id', '2031-05-03')!.text, /^Until .*2031/);
});
