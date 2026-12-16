import assert from 'node:assert/strict';
import test from 'node:test';
import { christmasYear, nextGift } from '../src/data/gifts.ts';

test('Navidad en Buenos Aires', () => {
  assert.equal(christmasYear(new Date('2026-12-25T02:59:59Z')), null);
  assert.equal(christmasYear(new Date('2026-12-25T03:00:00Z')), 2026);
  assert.equal(christmasYear(new Date('2027-01-01T02:59:59Z')), 2026);
  assert.equal(christmasYear(new Date('2027-01-01T03:00:00Z')), null);
});

test('cada integrante sale una sola vez', () => {
  const names = ['Denis','Maxi','Drizza','Castro','Alan','Alca'];
  let drawn = [];
  for (let i = 1; i <= names.length; i++) {
    drawn = nextGift(names, drawn);
    assert.equal(drawn.length, i);
  }
  assert.deepEqual(new Set(drawn), new Set(names));
  assert.deepEqual(nextGift(names, drawn), drawn);
});
