import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linesOf } from './lines.ts';

test('copying a line leaves out what it is', () => {
  assert.deepEqual(linesOf('Email: us@example.com\n\n Password:  a: b!c \nhttps://example.com\n4417'), [
    { text: 'Email: us@example.com', copy: 'us@example.com' },
    { text: 'Password:  a: b!c', copy: 'a: b!c' },
    { text: 'https://example.com', copy: 'https://example.com' },
    { text: '4417', copy: '4417' },
  ]);
});
