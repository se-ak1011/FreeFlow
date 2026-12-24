import assert from 'node:assert/strict';
import { test } from 'node:test';
import { joinSpeech } from './voice.types.ts';

test('speech that comes in sentences is put together', () => {
  assert.equal(joinSpeech('Back in May.', 'Bring the letter'), 'Back in May. Bring the letter');
  assert.equal(joinSpeech('', 'Hello '), 'Hello');
  assert.equal(joinSpeech('Hello', ''), 'Hello');
});

test('speech that comes as everything so far is not doubled', () => {
  assert.equal(joinSpeech('back in May', 'Back in May bring the letter'), 'Back in May bring the letter');
});
