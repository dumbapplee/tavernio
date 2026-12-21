import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../src/games.js';
import { createRound, decide, viewFor } from '../src/rounds.js';
import { answerHit } from '../src/fuzzy.js';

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
  assert.match(decision.targetLabel, /^mark /);
});

test('quiz and spectrum do not send the hidden answer to the player', () => {
  const quiz = createRound(game('quick-quiz'), 4);
  const spectrum = createRound(game('spectrum'), 9);
  assert.equal(quiz.view.answer, undefined);
  assert.equal(JSON.stringify(quiz.view).includes('"answer"'), false);
  assert.equal(spectrum.view.at, undefined);
  assert.equal(decide(spectrum, { position: spectrum.secret.at }, { position: spectrum.secret.at + 30 }, 'a', 'b').winnerId, 'a');
});

test('a correct quiz answer beats a faster wrong one', () => {
  const round = createRound(game('quick-quiz'), 2);
  const wrong = (round.secret.answerIndex + 1) % round.view.choices.length;
  const decision = decide(round, { choice: round.secret.answerIndex, elapsed: 1800 }, { choice: wrong, elapsed: 200 }, 'a', 'b');
  assert.equal(decision.winnerId, 'a');
  assert.equal(decision.targetLabel, String(round.secret.answer));
});

test('hue wrap counts as close in color ghost', () => {
  const round = createRound(game('color-ghost'), 1);
  round.secret = { h: 2, s: 60, l: 50 };
  const decision = decide(round, { h: 358, s: 60, l: 50 }, { h: 140, s: 60, l: 50 }, 'a', 'b');
  assert.equal(decision.winnerId, 'a');
});

test('colour ghost deals six swatches and exact matching beats a near colour', () => {
  const round = createRound(game('color-ghost'), 17);
  assert.equal(round.view.palette.length, 6);
  const near = round.view.palette.findIndex((_, index) => index !== round.secret.answerIndex);
  const exact = decide(
    round,
    { choice: round.secret.answerIndex, elapsed: 1500 },
    { choice: near, elapsed: 200 },
    'a',
    'b',
  );
  assert.equal(exact.winnerId, 'a');
  assert.equal(round.view.answerIndex, undefined);
});

test('rock paper scissors is decided as a best-of-three series', () => {
  const round = createRound(game('rock-paper-scissors'), 3);
  const decision = decide(
    round,
    { choices: ['rock', 'paper', 'scissors'] },
    { choices: ['rock', 'paper', 'scissors'] },
    'a',
    'b',
  );
  assert.equal(decision.winnerId, null);
});

test('close spellings in the player language count, and the view hides the answers', () => {
  assert.equal(answerHit('noitte', { en: ['night'], pt: ['noite'] }, 'pt'), true);
  assert.equal(answerHit('noite', { en: ['night'], pt: ['noite'] }, 'pt'), true);
  assert.equal(answerHit('night', { en: ['night'], pt: ['noite'] }, 'pt'), true);
  assert.equal(answerHit('dia', { en: ['night'], pt: ['noite'] }, 'pt'), false);
  assert.equal(answerHit('城堡', { zh: ['城堡'], en: ['castle'] }, 'zh'), true);
  const round = createRound(game('emoji-puzzle'), 8);
  round.secret.answers = { en: ['honey'], pt: ['mel'] };
  const decision = decide(round, { text: 'mell', locale: 'pt' }, { text: 'banana', locale: 'pt' }, 'a', 'b');
  assert.equal(decision.winnerId, 'a');
  const view = viewFor(createRound(game('complete-word'), 12), 'pt');
  assert.equal(view.answers, undefined);
  assert.equal(JSON.stringify(view).includes('"answers"'), false);
  assert.ok(view.pattern.includes('_'));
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
  assert.equal(valid.labels.a, 'invalid');
});
