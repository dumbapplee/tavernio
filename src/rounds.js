import { createRng } from './rng.js';

const QUIZ = [
  { prompt: 'Quanto é 7 × 8?', choices: ['54', '56', '64'], answer: 1 },
  { prompt: 'Quantos minutos tem uma hora e meia?', choices: ['60', '90', '120'], answer: 1 },
  { prompt: 'Qual destas letras é uma vogal?', choices: ['B', 'R', 'U'], answer: 2 },
  { prompt: '2, 4, 8, 16, …', choices: ['18', '24', '32'], answer: 2 },
  { prompt: 'Quantos lados tem um triângulo?', choices: ['3', '4', '5'], answer: 0 },
  { prompt: 'Qual é o dobro de 25?', choices: ['40', '50', '75'], answer: 1 },
  { prompt: 'Um ano bissexto tem quantos dias?', choices: ['365', '366', '364'], answer: 1 },
  { prompt: '10 − 3 × 2 = ?', choices: ['14', '4', '7'], answer: 1 },
];

const SUMS = [
  [12, 19], [27, 15], [33, 18], [21, 24], [16, 37], [42, 13], [28, 29], [35, 17],
];

const WORDS = ['bacalhau', 'janela', 'morango', 'estrela', 'castelo', 'ventania', 'cachorro', 'montanha', 'laranja', 'sapato'];

const EMOJI = [
  { clue: '🌙⭐', answer: 'noite' },
  { clue: '🌧️🌈', answer: 'arcoiris' },
  { clue: '🐝🍯', answer: 'mel' },
  { clue: '🔥🪵', answer: 'fogueira' },
  { clue: '🎂🕯️', answer: 'aniversario' },
  { clue: '🚢⚓', answer: 'porto' },
  { clue: '📚👓', answer: 'leitura' },
  { clue: '🧊🍋', answer: 'limonada' },
];

const SPECTRUM = [
  { left: 'silêncio', right: 'barulho', word: 'biblioteca', at: 22 },
  { left: 'frio', right: 'quente', word: 'sopa', at: 81 },
  { left: 'lento', right: 'rápido', word: 'tartaruga', at: 12 },
  { left: 'barato', right: 'caro', word: 'pão', at: 18 },
  { left: 'pequeno', right: 'enorme', word: 'elefante', at: 86 },
  { left: 'triste', right: 'feliz', word: 'segunda-feira', at: 28 },
  { left: 'mole', right: 'duro', word: 'pão de ontem', at: 74 },
  { left: 'cedo', right: 'tarde', word: 'meio-dia', at: 48 },
];

const PAIR_WORDS = ['SOL', 'MAR', 'PÃO', 'RIO', 'LUZ', 'MEL', 'VOZ', 'RÉ'];

const COLORS = [
  { name: 'vermelho', hex: '#b6402c' },
  { name: 'azul', hex: '#2c5f86' },
  { name: 'amarelo', hex: '#e0a03a' },
  { name: 'verde', hex: '#2f7d55' },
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
  return [...word].map((letter, index) => {
    if (index === 0 || rng() < 0.4) return letter.toUpperCase();
    return '_';
  }).join(' ');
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
    const sequence = Array.from({ length: 4 }, () => Math.floor(rng() * COLORS.length));
    return {
      view: {
        ...view,
        instruction: 'Vê a sequência. Quando acabar, repete-a pela mesma ordem.',
        colors: COLORS,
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
    const cards = shuffle(rng, [...PAIR_WORDS, ...PAIR_WORDS]);
    return {
      view: { ...view, instruction: 'Abre duas cartas de cada vez. Quem encontrar mais pares leva.', cards },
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
      view: { ...view, instruction: 'Uma pergunta. Acertar depressa vale mais do que acertar devagar.', prompt: question.prompt, choices: question.choices },
      secret: { answerIndex: question.answer, answer: question.choices[question.answer] },
    };
  },
  spectrum(rng, view) {
    const item = pick(rng, SPECTRUM);
    return {
      view: { ...view, instruction: 'Marca onde esta palavra fica entre os dois extremos.', left: item.left, right: item.right, word: item.word },
      secret: { at: item.at },
    };
  },
  'complete-word'(rng, view) {
    const answer = pick(rng, WORDS);
    return {
      view: { ...view, instruction: 'Completa a palavra. A primeira letra está dada.', pattern: maskWord(answer, rng), length: answer.length },
      secret: { answer },
    };
  },
  'emoji-puzzle'(rng, view) {
    const item = pick(rng, EMOJI);
    return {
      view: { ...view, instruction: 'Escreve a palavra que isto representa.', clue: item.clue },
      secret: { answer: item.answer },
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
  if (!build) throw new Error(`Jogo desconhecido: ${game.id}`);
  const round = build(rng, { id: game.id, name: game.name, seconds: game.seconds });
  round.submissions = {};
  round.tracks = {};
  round.result = null;
  round.deadline = 0;
  return round;
}

function miss(better) {
  return { value: better === 'low' ? 1e12 : -1e12, better, label: 'não jogou' };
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
    return { value: Math.abs(position - secret.target), better: 'low', label: String(Math.round(position)) };
  }
  if (id === 'blind-count') {
    const elapsed = Number(submission.elapsedMs);
    if (!Number.isFinite(elapsed)) return miss('low');
    return { value: Math.abs(elapsed - secret.targetMs), better: 'low', label: secondsLabel(elapsed) };
  }
  if (id === 'red-light') {
    if (submission.early) return { value: 1e9, better: 'low', label: 'cedo' };
    const elapsed = Number(submission.elapsedMs);
    if (!Number.isFinite(elapsed)) return miss('low');
    return { value: Math.max(0, elapsed), better: 'low', label: `${Math.round(elapsed)} ms` };
  }
  if (id === 'color-ghost') {
    const guess = { h: Number(submission.h), s: Number(submission.s), l: Number(submission.l) };
    if ([guess.h, guess.s, guess.l].some((part) => !Number.isFinite(part))) return miss('low');
    const error = colorError(secret, guess);
    return { value: error, better: 'low', label: `erro ${Math.round(error)}` };
  }
  if (id === 'spectrum') {
    const position = clamp(Number(submission.position), 0, 100);
    return { value: Math.abs(position - secret.at), better: 'low', label: String(Math.round(position)) };
  }
  if (id === 'quick-quiz' || id === 'secret-sum') {
    const correct = Number(submission.choice) === secret.answerIndex;
    const elapsed = Number(submission.elapsed) || 0;
    return { value: correct ? elapsed : 1e9, better: 'low', label: correct ? `${(elapsed / 1000).toFixed(2)}s` : 'errado' };
  }
  if (id === 'grid-memory') {
    const picked = new Set(submission.cells || []);
    const correct = round.view.cells.filter((cell) => picked.has(cell)).length;
    return { value: correct, better: 'high', label: `${correct}/${round.view.cells.length}` };
  }
  if (id === 'color-sequence') {
    const length = round.view.sequence.length;
    const correct = clamp(Number(submission.correct) || 0, 0, length);
    const elapsed = clamp(Number(submission.elapsed) || 0, 0, 99999);
    return { value: correct * 100000 - elapsed, better: 'high', label: `${correct}/${length}` };
  }
  if (id === 'memory-pairs') {
    const pairs = clamp(Number(submission.pairs) || 0, 0, 8);
    const elapsed = clamp(Number(submission.elapsed) || 0, 0, 99999);
    return { value: pairs * 100000 - elapsed, better: 'high', label: `${pairs} pares` };
  }
  if (id === 'count-objects') {
    const guess = Number(submission.guess);
    if (!Number.isFinite(guess)) return miss('low');
    return { value: Math.abs(guess - secret.count), better: 'low', label: String(Math.round(guess)) };
  }
  if (id === 'higher-lower') {
    const guesses = Number(submission.guesses) || 7;
    if (!submission.found) return { value: 100 + guesses, better: 'low', label: 'não acertou' };
    return { value: guesses, better: 'low', label: `${guesses} tentativas` };
  }
  if (id === 'complete-word' || id === 'emoji-puzzle') {
    const ok = norm(submission.text) === norm(secret.answer);
    const elapsed = Number(submission.elapsed) || 0;
    return { value: ok ? elapsed : 1e9, better: 'low', label: ok ? submission.text : 'errado' };
  }
  if (id === 'shortest-path') {
    const steps = pathSteps(round.view, submission.path);
    if (steps == null) return { value: 1e9, better: 'low', label: 'inválido' };
    return { value: steps, better: 'low', label: `${steps} passos` };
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

function targetLabel(round) {
  const id = round.view.id;
  if (id === 'stop-on-target') return `marca ${round.secret.target}`;
  if (id === 'blind-count') return secondsLabel(round.secret.targetMs);
  if (id === 'spectrum') return `${round.secret.at} · ${round.view.left} / ${round.view.right}`;
  if (id === 'count-objects') return `${round.secret.count} pontos`;
  if (id === 'higher-lower') return String(round.secret.number);
  if (id === 'quick-quiz' || id === 'secret-sum') return String(round.secret.answer);
  if (id === 'complete-word' || id === 'emoji-puzzle') return round.secret.answer;
  if (id === 'blind-auction') return `valor ${round.secret.value}`;
  if (id === 'color-ghost') return 'a cor mostrada';
  return null;
}

function finish(idA, idB, labelA, labelB, target, winnerId) {
  return {
    winnerId,
    labels: { [idA]: labelA, [idB]: labelB },
    targetLabel: target,
  };
}

export function decide(round, subA, subB, idA, idB) {
  const id = round.view.id;
  if (id === 'rock-paper-scissors') {
    const names = { rock: 'Pedra', paper: 'Papel', scissors: 'Tesoura' };
    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const choiceA = subA?.choice;
    const choiceB = subB?.choice;
    if (!names[choiceA] && !names[choiceB]) return finish(idA, idB, 'não jogou', 'não jogou', null, null);
    if (!names[choiceA]) return finish(idA, idB, 'não jogou', names[choiceB], null, idB);
    if (!names[choiceB]) return finish(idA, idB, names[choiceA], 'não jogou', null, idA);
    let winnerId = null;
    if (beats[choiceA] === choiceB) winnerId = idA;
    if (beats[choiceB] === choiceA) winnerId = idB;
    return finish(idA, idB, names[choiceA], names[choiceB], null, winnerId);
  }

  if (id === 'dice-duel' || id === 'high-cards') {
    const played = (sub) => sub && !sub.miss;
    if (!played(subA) && !played(subB)) return finish(idA, idB, 'não jogou', 'não jogou', null, null);
    if (id === 'dice-duel') {
      const [diceA, diceB] = round.secret.rolls;
      const sum = (dice) => dice[0] + dice[1];
      const labelA = played(subA) ? `${diceA[0]}+${diceA[1]} = ${sum(diceA)}` : 'não jogou';
      const labelB = played(subB) ? `${diceB[0]}+${diceB[1]} = ${sum(diceB)}` : 'não jogou';
      if (!played(subA)) return finish(idA, idB, labelA, labelB, null, idB);
      if (!played(subB)) return finish(idA, idB, labelA, labelB, null, idA);
      const winnerId = sum(diceA) === sum(diceB) ? null : sum(diceA) > sum(diceB) ? idA : idB;
      return finish(idA, idB, labelA, labelB, null, winnerId);
    }
    const [cardA, cardB] = round.secret.cards;
    const labelA = played(subA) ? String(cardA) : 'não jogou';
    const labelB = played(subB) ? String(cardB) : 'não jogou';
    if (!played(subA)) return finish(idA, idB, labelA, labelB, null, idB);
    if (!played(subB)) return finish(idA, idB, labelA, labelB, null, idA);
    const winnerId = cardA === cardB ? null : cardA > cardB ? idA : idB;
    return finish(idA, idB, labelA, labelB, null, winnerId);
  }

  if (id === 'blind-auction') {
    const value = round.secret.value;
    const bidA = subA?.miss ? null : clamp(Number(subA?.bid), 0, 100);
    const bidB = subB?.miss ? null : clamp(Number(subB?.bid), 0, 100);
    const profit = (bid, other) => (bid == null || other == null || bid <= other ? 0 : value - bid);
    const profitA = subA?.miss ? -1e9 : profit(bidA, bidB);
    const profitB = subB?.miss ? -1e9 : profit(bidB, bidA);
    if (bidA != null && bidB != null && bidA === bidB) {
      return finish(idA, idB, `oferta ${Math.round(bidA)}`, `oferta ${Math.round(bidB)}`, `valor ${value}`, null);
    }
    const winnerId = profitA === profitB ? null : profitA > profitB ? idA : idB;
    const label = (bid, gained) => (bid == null ? 'não jogou' : `oferta ${Math.round(bid)}, lucro ${Math.round(gained)}`);
    return finish(idA, idB, label(bidA, profitA), label(bidB, profitB), `valor ${value}`, winnerId);
  }

  const left = score(round, subA);
  const right = score(round, subB);
  let winnerId = null;
  if (left.value !== right.value) {
    const leftWins = left.better === 'low' ? left.value < right.value : left.value > right.value;
    winnerId = leftWins ? idA : idB;
  }
  return finish(idA, idB, left.label, right.label, targetLabel(round), winnerId);
}

export function takeGuess(round, playerId, guess) {
  const number = Math.round(Number(guess));
  if (!Number.isInteger(number) || number < 1 || number > 100) return { error: 'Escreve um número de 1 a 100.' };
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
      ? { text: secret.answer, elapsed: 2800 + Math.random() * 2500 }
      : { text: 'passa', elapsed: 2000 };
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
