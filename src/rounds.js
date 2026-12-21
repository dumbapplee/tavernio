import { createRng } from './rng.js';
import { answerHit } from './fuzzy.js';
import { COLOR_IDS, EMOJI, PAIR_IDS, QUIZ, SPECTRUM, WORDS } from './content.js';
import { t } from '../public/copy.js';
import { formatFact } from './labels.js';

const SUMS = [
  [12, 19], [27, 15], [33, 18], [21, 24], [16, 37], [42, 13], [28, 29], [35, 17],
];

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function shuffle(rng, list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function maskWord(word, rng) {
  const chars = [...word];
  return chars.map((letter, index) => {
    if (letter === ' ') return ' ';
    if (chars.length > 1 && (index === 0 || rng() < 0.34)) return letter.toLocaleUpperCase();
    return '_';
  }).join(' ');
}

function overlay(round, locale) {
  const id = round.view.id;
  const view = {
    name: t(locale, `game.${id}`),
    instruction: t(locale, `how.${id}`),
  };
  if (id === 'color-sequence') {
    view.colors = round.view.colors.map((color) => ({ ...color, name: t(locale, `color.${color.id}`) }));
  }
  if (id === 'memory-pairs') {
    view.cards = round.view.cardIds.map((pair) => ({ pair, label: t(locale, `pair.${pair}`) }));
  }
  if (id === 'quick-quiz') view.prompt = t(locale, round.view.promptKey);
  if (id === 'spectrum') {
    const item = SPECTRUM.find((entry) => entry.id === round.view.spectrumId);
    view.left = t(locale, `pole.${item.left}`);
    view.right = t(locale, `pole.${item.right}`);
    view.word = t(locale, `spec.${item.word}`);
  }
  if (id === 'complete-word') {
    const word = (round.secret.answers[locale] || round.secret.answers.en)[0];
    view.pattern = maskWord(word, createRng((round.seed ^ 0x51a7) >>> 0));
    view.length = [...word].length;
  }
  return view;
}

export function viewFor(round, locale) {
  return { ...round.view, ...overlay(round, locale || 'en') };
}

function neighbors(size, cell) {
  const row = Math.floor(cell / size);
  const col = cell % size;
  const cells = [];
  if (row > 0) cells.push(cell - size);
  if (row < size - 1) cells.push(cell + size);
  if (col > 0) cells.push(cell - 1);
  if (col < size - 1) cells.push(cell + 1);
  return cells;
}

export function shortestPath(size, blocks, start, end) {
  const blocked = new Set(blocks);
  const queue = [start];
  const prev = new Map([[start, -1]]);
  while (queue.length) {
    const current = queue.shift();
    if (current === end) break;
    for (const next of neighbors(size, current)) {
      if (blocked.has(next) || prev.has(next)) continue;
      prev.set(next, current);
      queue.push(next);
    }
  }
  if (!prev.has(end)) return null;
  const path = [];
  for (let current = end; current !== -1; current = prev.get(current)) path.push(current);
  return path.reverse();
}

function makeBlocks(rng, size, start, end) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const blocks = [];
    while (blocks.length < 9) {
      const cell = Math.floor(rng() * size * size);
      if (cell !== start && cell !== end && !blocks.includes(cell)) blocks.push(cell);
    }
    if (shortestPath(size, blocks, start, end)) return blocks;
  }
  return [];
}

function colorError(target, guess) {
  const hueDelta = Math.abs(target.h - guess.h) % 360;
  const hue = Math.min(hueDelta, 360 - hueDelta) / 1.8;
  return hue + Math.abs(target.s - guess.s) * 0.45 + Math.abs(target.l - guess.l) * 0.55;
}

function norm(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]/g, '');
}

function secondsLabel(ms) {
  return `${(Number(ms) / 1000).toFixed(3)}s`;
}

const builders = {
  'color-ghost'(rng, view) {
    const color = {
      h: Math.floor(rng() * 360),
      s: 48 + Math.floor(rng() * 42),
      l: 36 + Math.floor(rng() * 28),
    };
    return {
      view: { ...view, instruction: 'A cor fica dois segundos. Depois reconstrói-a com os controlos.', flash: color },
      secret: color,
    };
  },
  'blind-count'(rng, view) {
    const targetMs = 2500 + Math.floor(rng() * 81) * 50;
    return {
      view: { ...view, instruction: 'Toca quando achares que passou este tempo. Não há relógio.', targetMs },
      secret: { targetMs },
    };
  },
  'stop-on-target'(rng, view) {
    const target = 22 + Math.floor(rng() * 57);
    return {
      view: { ...view, instruction: 'Para a barra em cima da marca vermelha.', target },
      secret: { target },
    };
  },
  'red-light'(rng, view) {
    const delayMs = 1200 + Math.floor(rng() * 2001);
    return {
      view: { ...view, instruction: 'Toca só quando a mesa ficar vermelha. Se tocares antes, perdes a ronda.', delayMs },
      secret: { delayMs },
    };
  },
  'color-sequence'(rng, view) {
    const sequence = Array.from({ length: 4 }, () => Math.floor(rng() * COLOR_IDS.length));
    return {
      view: {
        ...view,
        colors: COLOR_IDS.map((color) => ({ ...color, name: color.id })),
        sequence,
      },
      secret: { sequence },
    };
  },
  'grid-memory'(rng, view) {
    const cells = [];
    while (cells.length < 5) {
      const cell = Math.floor(rng() * 16);
      if (!cells.includes(cell)) cells.push(cell);
    }
    return {
      view: { ...view, instruction: 'Memoriza as 5 casas acesas. Depois marca as mesmas.', cells, count: 5 },
      secret: { cells },
    };
  },
  'memory-pairs'(rng, view) {
    const cardIds = shuffle(rng, [...PAIR_IDS, ...PAIR_IDS]);
    return {
      view: { ...view, cardIds },
      secret: { pairs: 8 },
    };
  },
  'higher-lower'(rng, view) {
    const number = 1 + Math.floor(rng() * 100);
    return {
      view: { ...view, instruction: 'Adivinha o número de 1 a 100. Dizemos se é maior ou menor.', min: 1, max: 100, maxGuesses: 7 },
      secret: { number },
    };
  },
  'secret-sum'(rng, view) {
    const [a, b] = pick(rng, SUMS);
    const answer = a + b;
    const choices = shuffle(rng, [answer, answer + 7, answer - 5]);
    return {
      view: { ...view, instruction: 'Escolhe o resultado. Se acertares, o mais rápido leva.', prompt: `${a} + ${b}`, choices },
      secret: { answerIndex: choices.indexOf(answer), answer },
    };
  },
  'count-objects'(rng, view) {
    const count = 14 + Math.floor(rng() * 19);
    const dots = Array.from({ length: count }, () => ({
      x: 8 + rng() * 84,
      y: 8 + rng() * 84,
    }));
    return {
      view: { ...view, instruction: 'Conta os pontos enquanto estão visíveis. Depois escreve o número.', dots },
      secret: { count },
    };
  },
  'quick-quiz'(rng, view) {
    const question = pick(rng, QUIZ);
    return {
      view: { ...view, promptKey: question.prompt, choices: question.choices },
      secret: { answerIndex: question.answer, answer: question.choices[question.answer] },
    };
  },
  spectrum(rng, view) {
    const item = pick(rng, SPECTRUM);
    return {
      view: { ...view, spectrumId: item.id },
      secret: { at: item.at, id: item.id },
    };
  },
  'complete-word'(rng, view) {
    const item = pick(rng, WORDS);
    return {
      view: { ...view, wordId: item.id },
      secret: { answers: item.answers, id: item.id },
    };
  },
  'emoji-puzzle'(rng, view) {
    const item = pick(rng, EMOJI);
    return {
      view: { ...view, clue: item.clue, emojiId: item.id },
      secret: { answers: item.answers, id: item.id },
    };
  },
  'rock-paper-scissors'(_rng, view) {
    return {
      view: { ...view, instruction: 'Uma jogada. Empate não dá ponto a ninguém.' },
      secret: {},
    };
  },
  'dice-duel'(rng, view) {
    const roll = () => 1 + Math.floor(rng() * 6);
    return {
      view: { ...view, instruction: 'Cada um lança dois dados. A soma mais alta leva.' },
      secret: { rolls: [[roll(), roll()], [roll(), roll()]] },
    };
  },
  'high-cards'(rng, view) {
    const first = 2 + Math.floor(rng() * 13);
    let second = 2 + Math.floor(rng() * 13);
    if (second === first) second = first === 14 ? 13 : first + 1;
    return {
      view: { ...view, instruction: 'Cada um vira uma carta. A mais alta leva.' },
      secret: { cards: [first, second] },
    };
  },
  'blind-auction'(rng, view) {
    const value = 28 + Math.floor(rng() * 48);
    return {
      view: { ...view, instruction: 'Quem oferecer mais fica com o lote. Lucro = valor secreto − oferta. Oferecer acima do valor dá lucro negativo.' },
      secret: { value },
    };
  },
  'shortest-path'(rng, view) {
    const size = 7;
    const start = 0;
    const end = size * size - 1;
    const blocks = makeBlocks(rng, size, start, end);
    return {
      view: { ...view,       instruction: 'Liga o S ao E pelas casas livres, na horizontal ou vertical. Clica na última casa para desfazer. O caminho mais curto leva.', size, blocks, start, end },
      secret: { size, blocks, start, end },
    };
  },
};

export function createRound(game, seed) {
  const rng = createRng(seed >>> 0);
  const build = builders[game.id];
  if (!build) throw new Error(`Unknown game: ${game.id}`);
  const round = build(rng, { id: game.id, name: game.name, seconds: game.seconds });
  round.seed = seed >>> 0;
  round.submissions = {};
  round.tracks = {};
  round.result = null;
  round.deadline = 0;
  Object.assign(round.view, overlay(round, 'en'));
  return round;
}

function miss(better) {
  return { value: better === 'low' ? 1e12 : -1e12, better, fact: { code: 'miss' } };
}

function betterOf(id) {
  if (['grid-memory', 'memory-pairs', 'color-sequence', 'dice-duel', 'high-cards'].includes(id)) return 'high';
  return 'low';
}

function score(round, submission) {
  const id = round.view.id;
  const secret = round.secret;
  if (!submission || submission.miss) return miss(betterOf(id));

  if (id === 'stop-on-target') {
    const position = clamp(Number(submission.position), 0, 100);
    return { value: Math.abs(position - secret.target), better: 'low', fact: { code: 'number', n: Math.round(position) } };
  }
  if (id === 'blind-count') {
    const elapsed = Number(submission.elapsedMs);
    if (!Number.isFinite(elapsed)) return miss('low');
    return { value: Math.abs(elapsed - secret.targetMs), better: 'low', fact: { code: 'seconds', n: elapsed } };
  }
  if (id === 'red-light') {
    if (submission.early) return { value: 1e9, better: 'low', fact: { code: 'early' } };
    const elapsed = Number(submission.elapsedMs);
    if (!Number.isFinite(elapsed)) return miss('low');
    return { value: Math.max(0, elapsed), better: 'low', fact: { code: 'ms', n: elapsed } };
  }
  if (id === 'color-ghost') {
    const guess = { h: Number(submission.h), s: Number(submission.s), l: Number(submission.l) };
    if ([guess.h, guess.s, guess.l].some((part) => !Number.isFinite(part))) return miss('low');
    const error = colorError(secret, guess);
    return { value: error, better: 'low', fact: { code: 'error', n: Math.round(error) } };
  }
  if (id === 'spectrum') {
    const position = clamp(Number(submission.position), 0, 100);
    return { value: Math.abs(position - secret.at), better: 'low', fact: { code: 'number', n: Math.round(position) } };
  }
  if (id === 'quick-quiz' || id === 'secret-sum') {
    const correct = Number(submission.choice) === secret.answerIndex;
    const elapsed = Number(submission.elapsed) || 0;
    return { value: correct ? elapsed : 1e9, better: 'low', fact: correct ? { code: 'seconds', n: elapsed } : { code: 'wrong' } };
  }
  if (id === 'grid-memory') {
    const picked = new Set(submission.cells || []);
    const correct = round.view.cells.filter((cell) => picked.has(cell)).length;
    return { value: correct, better: 'high', fact: { code: 'fraction', n: correct, total: round.view.cells.length } };
  }
  if (id === 'color-sequence') {
    const length = round.view.sequence.length;
    const correct = clamp(Number(submission.correct) || 0, 0, length);
    const elapsed = clamp(Number(submission.elapsed) || 0, 0, 99999);
    return { value: correct * 100000 - elapsed, better: 'high', fact: { code: 'fraction', n: correct, total: length } };
  }
  if (id === 'memory-pairs') {
    const pairs = clamp(Number(submission.pairs) || 0, 0, 8);
    const elapsed = clamp(Number(submission.elapsed) || 0, 0, 99999);
    return { value: pairs * 100000 - elapsed, better: 'high', fact: { code: 'pairs', n: pairs } };
  }
  if (id === 'count-objects') {
    const guess = Number(submission.guess);
    if (!Number.isFinite(guess)) return miss('low');
    return { value: Math.abs(guess - secret.count), better: 'low', fact: { code: 'number', n: Math.round(guess) } };
  }
  if (id === 'higher-lower') {
    const guesses = Number(submission.guesses) || 7;
    if (!submission.found) return { value: 100 + guesses, better: 'low', fact: { code: 'notFound' } };
    return { value: guesses, better: 'low', fact: { code: 'guesses', n: guesses } };
  }
  if (id === 'complete-word' || id === 'emoji-puzzle') {
    const ok = answerHit(submission.text, secret.answers, submission.locale || 'en');
    const elapsed = Number(submission.elapsed) || 0;
    return { value: ok ? elapsed : 1e9, better: 'low', fact: ok ? { code: 'text', text: submission.text } : { code: 'wrong' } };
  }
  if (id === 'shortest-path') {
    const steps = pathSteps(round.view, submission.path);
    if (steps == null) return { value: 1e9, better: 'low', fact: { code: 'invalid' } };
    return { value: steps, better: 'low', fact: { code: 'steps', n: steps } };
  }
  return miss(betterOf(id));
}

function pathSteps(view, path) {
  if (!Array.isArray(path) || path[0] !== view.start || path.at(-1) !== view.end) return null;
  const blocked = new Set(view.blocks);
  const seen = new Set();
  for (let i = 0; i < path.length; i += 1) {
    const cell = path[i];
    if (!Number.isInteger(cell) || cell < 0 || cell >= view.size * view.size || blocked.has(cell) || seen.has(cell)) return null;
    seen.add(cell);
    if (i === 0) continue;
    const prev = path[i - 1];
    const sameRow = Math.floor(cell / view.size) === Math.floor(prev / view.size);
    const sameCol = cell % view.size === prev % view.size;
    const adjacent = Math.abs(cell - prev) === 1 && sameRow || Math.abs(cell - prev) === view.size && sameCol;
    if (!adjacent) return null;
  }
  return path.length - 1;
}

function targetFact(round) {
  const id = round.view.id;
  if (id === 'stop-on-target') return { code: 'mark', n: round.secret.target };
  if (id === 'blind-count') return { code: 'seconds', n: round.secret.targetMs };
  if (id === 'spectrum') return { code: 'spectrum', id: round.secret.id, at: round.secret.at };
  if (id === 'count-objects') return { code: 'dots', n: round.secret.count };
  if (id === 'higher-lower') return { code: 'number', n: round.secret.number };
  if (id === 'quick-quiz' || id === 'secret-sum') return { code: 'text', text: String(round.secret.answer) };
  if (id === 'complete-word') return { code: 'word', id: round.secret.id };
  if (id === 'emoji-puzzle') return { code: 'emoji', id: round.secret.id };
  if (id === 'blind-auction') return { code: 'value', n: round.secret.value };
  if (id === 'color-ghost') return { code: 'shown' };
  return null;
}

function finish(idA, idB, factA, factB, target, winnerId) {
  return {
    winnerId,
    facts: { [idA]: factA, [idB]: factB },
    target,
    labels: { [idA]: formatFact(factA, 'en'), [idB]: formatFact(factB, 'en') },
    targetLabel: target ? formatFact(target, 'en') : null,
  };
}

export function decide(round, subA, subB, idA, idB) {
  const id = round.view.id;
  if (id === 'rock-paper-scissors') {
    const names = { rock: 'rock', paper: 'paper', scissors: 'scissors' };
    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const choiceA = subA?.choice;
    const choiceB = subB?.choice;
    const played = (choice) => (names[choice] ? { code: 'rps', choice } : { code: 'miss' });
    if (!names[choiceA] && !names[choiceB]) return finish(idA, idB, played(choiceA), played(choiceB), null, null);
    if (!names[choiceA]) return finish(idA, idB, played(choiceA), played(choiceB), null, idB);
    if (!names[choiceB]) return finish(idA, idB, played(choiceA), played(choiceB), null, idA);
    let winnerId = null;
    if (beats[choiceA] === choiceB) winnerId = idA;
    if (beats[choiceB] === choiceA) winnerId = idB;
    return finish(idA, idB, played(choiceA), played(choiceB), null, winnerId);
  }

  if (id === 'dice-duel' || id === 'high-cards') {
    const played = (sub) => sub && !sub.miss;
    if (!played(subA) && !played(subB)) return finish(idA, idB, 'não jogou', 'não jogou', null, null);
    if (id === 'dice-duel') {
      const [diceA, diceB] = round.secret.rolls;
      const sum = (dice) => dice[0] + dice[1];
      const factA = played(subA) ? { code: 'dice', a: diceA[0], b: diceA[1] } : { code: 'miss' };
      const factB = played(subB) ? { code: 'dice', a: diceB[0], b: diceB[1] } : { code: 'miss' };
      if (!played(subA)) return finish(idA, idB, factA, factB, null, idB);
      if (!played(subB)) return finish(idA, idB, factA, factB, null, idA);
      const winnerId = sum(diceA) === sum(diceB) ? null : sum(diceA) > sum(diceB) ? idA : idB;
      return finish(idA, idB, factA, factB, null, winnerId);
    }
    const [cardA, cardB] = round.secret.cards;
    const factA = played(subA) ? { code: 'card', n: cardA } : { code: 'miss' };
    const factB = played(subB) ? { code: 'card', n: cardB } : { code: 'miss' };
    if (!played(subA)) return finish(idA, idB, factA, factB, null, idB);
    if (!played(subB)) return finish(idA, idB, factA, factB, null, idA);
    const winnerId = cardA === cardB ? null : cardA > cardB ? idA : idB;
    return finish(idA, idB, factA, factB, null, winnerId);
  }

  if (id === 'blind-auction') {
    const value = round.secret.value;
    const bidA = subA?.miss ? null : clamp(Number(subA?.bid), 0, 100);
    const bidB = subB?.miss ? null : clamp(Number(subB?.bid), 0, 100);
    const profit = (bid, other) => (bid == null || other == null || bid <= other ? 0 : value - bid);
    const profitA = subA?.miss ? -1e9 : profit(bidA, bidB);
    const profitB = subB?.miss ? -1e9 : profit(bidB, bidA);
    if (bidA != null && bidB != null && bidA === bidB) {
      return finish(idA, idB, { code: 'offer', bid: Math.round(bidA) }, { code: 'offer', bid: Math.round(bidB) }, { code: 'value', n: value }, null);
    }
    const winnerId = profitA === profitB ? null : profitA > profitB ? idA : idB;
    const fact = (bid, gained) => (bid == null ? { code: 'miss' } : { code: 'bid', bid: Math.round(bid), profit: Math.round(gained) });
    return finish(idA, idB, fact(bidA, profitA), fact(bidB, profitB), { code: 'value', n: value }, winnerId);
  }

  const left = score(round, subA);
  const right = score(round, subB);
  let winnerId = null;
  if (left.value !== right.value) {
    const leftWins = left.better === 'low' ? left.value < right.value : left.value > right.value;
    winnerId = leftWins ? idA : idB;
  }
  return finish(idA, idB, left.fact, right.fact, targetFact(round), winnerId);
}

export function takeGuess(round, playerId, guess) {
  const number = Math.round(Number(guess));
  if (!Number.isInteger(number) || number < 1 || number > 100) return { error: 'rangeError' };
  if (round.submissions[playerId]) {
    const count = round.tracks[playerId]?.guesses.length || 0;
    return { done: true, hint: 'exact', count, found: true };
  }
  const track = round.tracks[playerId] || { guesses: [] };
  round.tracks[playerId] = track;
  track.guesses.push(number);
  const hint = number === round.secret.number ? 'exact' : number < round.secret.number ? 'higher' : 'lower';
  const done = hint === 'exact' || track.guesses.length >= round.view.maxGuesses;
  if (done) {
    round.submissions[playerId] = { guesses: track.guesses.length, found: hint === 'exact' };
  }
  return { hint, count: track.guesses.length, done, found: hint === 'exact' };
}

export function botSubmission(round) {
  const id = round.view.id;
  const secret = round.secret;
  const wobble = (amount) => (Math.random() * 2 - 1) * amount;
  if (id === 'stop-on-target') return { position: clamp(secret.target + wobble(12) + (Math.random() < 0.5 ? 7 : -7), 0, 100) };
  if (id === 'blind-count') return { elapsedMs: secret.targetMs + wobble(220) + 160 };
  if (id === 'red-light') {
    return Math.random() < 0.08
      ? { early: true, elapsedMs: 0 }
      : { early: false, elapsedMs: 260 + Math.random() * 280 };
  }
  if (id === 'color-ghost') {
    return {
      h: (secret.h + wobble(26) + 360) % 360,
      s: clamp(secret.s + wobble(16), 0, 100),
      l: clamp(secret.l + wobble(12), 0, 100),
    };
  }
  if (id === 'spectrum') return { position: clamp(secret.at + wobble(14) + 7, 0, 100) };
  if (id === 'quick-quiz' || id === 'secret-sum') {
    const wrong = (secret.answerIndex + 1 + Math.floor(Math.random() * 2)) % round.view.choices.length;
    return Math.random() < 0.62
      ? { choice: secret.answerIndex, elapsed: 1200 + Math.random() * 1800 }
      : { choice: wrong, elapsed: 900 };
  }
  if (id === 'grid-memory') {
    const cells = [...round.view.cells];
    if (Math.random() < 0.7) cells.splice(Math.floor(Math.random() * cells.length), 1);
    return { cells };
  }
  if (id === 'color-sequence') {
    const length = round.view.sequence.length;
    return { correct: Math.random() < 0.45 ? length : length - 1, elapsed: 2200 };
  }
  if (id === 'memory-pairs') return { pairs: 3 + Math.floor(Math.random() * 4), elapsed: 9000 };
  if (id === 'count-objects') return { guess: secret.count + Math.round(wobble(5)) };
  if (id === 'complete-word' || id === 'emoji-puzzle') {
    return Math.random() < 0.5
      ? { text: secret.answers.en[0], elapsed: 2800 + Math.random() * 2500, locale: 'en' }
      : { text: 'pass', elapsed: 2000, locale: 'en' };
  }
  if (id === 'rock-paper-scissors') return { choice: ['rock', 'paper', 'scissors'][Math.floor(Math.random() * 3)] };
  if (id === 'dice-duel' || id === 'high-cards') return { ready: true };
  if (id === 'blind-auction') return { bid: clamp(Math.round(secret.value + wobble(16) - 6), 0, 100) };
  if (id === 'shortest-path') {
    if (Math.random() < 0.45) return { path: [round.view.start] };
    return { path: shortestPath(round.view.size, round.view.blocks, round.view.start, round.view.end) || [] };
  }
  return { miss: true };
}
