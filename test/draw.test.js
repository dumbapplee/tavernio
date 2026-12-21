import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawGames } from '../src/draw.js';
import { GAMES } from '../src/games.js';

test('same seed gives the same three games for both players', () => {
  assert.deepEqual(drawGames(42).map((g) => g.id), drawGames(42).map((g) => g.id));
});

test('returns three distinct games from the pool', () => {
  const ids = drawGames(7).map((g) => g.id);
  assert.equal(ids.length, 3);
  assert.equal(new Set(ids).size, 3);
  for (const id of ids) assert.ok(GAMES.some((g) => g.id === id));
});

test('never puts two games of the same category back to back', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const picked = drawGames(seed);
    for (let i = 1; i < picked.length; i++) {
      assert.notEqual(picked[i].category, picked[i - 1].category, `seed ${seed}`);
    }
  }
});
