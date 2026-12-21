import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../src/games.js';
import { createRound, decide } from '../src/rounds.js';

function game(id) {
  return GAMES.find((entry) => entry.id === id);
}

test('every catalogue game deals a visible instruction', () => {
  for (const entry of GAMES) {
    const round = createRound(entry, 21);
    assert.equal(round.view.id, entry.id);
    assert.ok(round.view.instruction.length > 12);
  }
});

test('stop target is part of the round the player sees, and the closer stop wins', () => {
  const round = createRound(game('stop-on-target'), 11);
  assert.equal(round.view.target, round.secret.target);
  assert.ok(round.view.target >= 22 && round.view.target <= 78);
  const decision = decide(round, { position: round.secret.target + 1 }, { position: round.secret.target + 24 }, 'a', 'b');
  assert.equal(decision.winnerId, 'a');
  assert.match(decision.targetLabel, /^marca /);
});

test('quiz and spectrum do not send the hidden answer to the player', () => {
  const quiz = createRound(game('quick-quiz'), 4);
  const spectrum = createRound(game('spectrum'), 9);
  assert.equal(quiz.view.answer, undefined);
  assert.equal(JSON.stringify(quiz.view).includes('"answer"'), false);
  assert.equal(spectrum.view.at, undefined);
  assert.equal(decide(spectrum, { position: spectrum.secret.at }, { position: spectrum.secret.at + 30 }, 'a', 'b').winnerId, 'a');
});

test('a correct sum beats a faster wrong sum', () => {
  const round = createRound(game('secret-sum'), 2);
  const decision = decide(round, { choice: round.secret.answerIndex, elapsed: 1800 }, { choice: (round.secret.answerIndex + 1) % 3, elapsed: 200 }, 'a', 'b');
  assert.equal(decision.winnerId, 'a');
  assert.equal(decision.targetLabel, String(round.secret.answer));
});

test('hue wrap counts as close in color ghost', () => {
  const round = createRound(game('color-ghost'), 1);
  round.secret = { h: 2, s: 60, l: 50 };
  const decision = decide(round, { h: 358, s: 60, l: 50 }, { h: 140, s: 60, l: 50 }, 'a', 'b');
  assert.equal(decision.winnerId, 'a');
});

test('overbidding the secret value loses the auction', () => {
  const round = createRound(game('blind-auction'), 6);
  round.secret.value = 50;
  const decision = decide(round, { bid: 80 }, { bid: 40 }, 'a', 'b');
  assert.equal(decision.winnerId, 'b');
  assert.equal(decision.targetLabel, 'valor 50');
});

test('a jumped path does not beat a short valid path', () => {
  const round = createRound(game('shortest-path'), 15);
  const valid = decide(
    round,
    { path: [round.view.start] },
    { path: [round.view.start, round.view.end] },
    'a',
    'b',
  );
  assert.notEqual(valid.labels.b, '0 passos');
  assert.equal(valid.labels.a, 'inválido');
});
