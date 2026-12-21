import { GAMES } from './games.js';
import { createRng } from './rng.js';

// Picks `count` distinct games from the pool with a shared seed. Never picks two of the same category in a row,
// so a match does not turn into three reaction tests.
export function drawGames(seed, count = 3, pool = GAMES.filter((game) => game.implemented)) {
  const next = createRng(seed);
  const remaining = [...pool];
  const picked = [];
  while (picked.length < count && remaining.length > 0) {
    const lastCategory = picked.at(-1)?.category;
    const candidates = remaining.filter((g) => g.category !== lastCategory);
    const source = candidates.length > 0 ? candidates : remaining;
    const choice = source[Math.floor(next() * source.length)];
    picked.push(choice);
    remaining.splice(remaining.indexOf(choice), 1);
  }
  return picked;
}
