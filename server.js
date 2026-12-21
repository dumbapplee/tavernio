import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import crypto from 'node:crypto';
import { GAMES } from './src/games.js';
import { drawGames } from './src/draw.js';

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = join(process.cwd(), 'public');
const players = new Map();
const queue = [];
const matches = new Map();

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function id(prefix = '') {
  return prefix + crypto.randomBytes(8).toString('hex');
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function body(req) {
  let data = '';
  for await (const chunk of req) data += chunk;
  try { return JSON.parse(data || '{}'); } catch { return {}; }
}

function makeRound(game, matchSeed, roundIndex) {
  const seed = (matchSeed + roundIndex * 7919) >>> 0;
  const random = crypto.createHash('sha256').update(String(seed)).digest().readUInt32BE(0) / 0xffffffff;
  const payload = { id: game.id, name: game.name, seconds: game.seconds };

  if (game.id === 'blind-count') payload.targetMs = 3000 + Math.floor(random * 4001);
  if (game.id === 'red-light') payload.delayMs = 1000 + Math.floor(random * 3000);
  if (game.id === 'quick-quiz') {
    const questions = [
      { prompt: 'Qual é a capital de Portugal?', choices: ['Lisboa', 'Porto', 'Coimbra'], answer: 'Lisboa' },
      { prompt: 'Quantos lados tem um hexágono?', choices: ['5', '6', '8'], answer: '6' },
      { prompt: 'Qual é o maior oceano?', choices: ['Atlântico', 'Índico', 'Pacífico'], answer: 'Pacífico' },
      { prompt: '2 + 2 × 3 = ?', choices: ['8', '12', '10'], answer: '8' },
    ];
    payload.question = questions[Math.floor(random * questions.length)];
  }
  if (game.id === 'spectrum') {
    payload.left = 'Muito frio';
    payload.right = 'Muito quente';
    payload.word = ['Polo Norte', 'Gelado', 'Fogo', 'Praia', 'Chocolate quente'][Math.floor(random * 5)];
  }
  if (game.id === 'grid-memory') {
    const size = 16;
    const count = 5;
    const cells = [];
    let value = seed;
    while (cells.length < count) {
      value = (value * 1664525 + 1013904223) >>> 0;
      const cell = value % size;
      if (!cells.includes(cell)) cells.push(cell);
    }
    payload.cells = cells;
  }
  if (game.id === 'secret-sum') {
    payload.a = 10 + Math.floor(random * 40);
    payload.b = 10 + Math.floor(random * 40);
  }
  if (game.id === 'stop-on-target') payload.targetPercent = 35 + Math.floor(random * 31);
  return payload;
}

function createMatch(playerA, playerB) {
  const matchId = id('m_');
  const seed = crypto.randomBytes(4).readUInt32BE(0);
  const games = drawGames(seed, 3);
  const match = {
    id: matchId,
    seed,
    players: [playerA.id, playerB.id],
    roundIndex: 0,
    rounds: games.map((game, index) => ({ game, payload: makeRound(game, seed, index), submissions: {}, resolved: null })),
    scores: { [playerA.id]: 0, [playerB.id]: 0 },
  };
  matches.set(matchId, match);
  playerA.matchId = matchId;
  playerB.matchId = matchId;
  playerA.status = 'in_match';
  playerB.status = 'in_match';
  return match;
}

function publicMatch(match, playerId) {
  const round = match.rounds[match.roundIndex];
  const opponentId = match.players.find((entry) => entry !== playerId);
  const opponent = players.get(opponentId);
  return {
    id: match.id,
    roundIndex: match.roundIndex,
    roundCount: match.rounds.length,
    round: round ? round.payload : null,
    roundResult: match.rounds[match.roundIndex]?.resolved || match.lastResult,
    scores: match.scores,
    playerId,
    opponentName: opponent?.name || 'Oponente',
    status: match.roundIndex >= match.rounds.length ? 'finished' : 'playing',
  };
}

function resolveRound(match) {
  const round = match.rounds[match.roundIndex];
  if (round.resolved) return;
  const [a, b] = match.players;
  const sa = round.submissions[a];
  const sb = round.submissions[b];
  if (!sa || !sb) return;

  let aWon = false;
  let bWon = false;
  let detail = '';
  const gameId = round.payload.id;

  if (gameId === 'rock-paper-scissors') {
    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    aWon = beats[sa.choice] === sb.choice;
    bWon = beats[sb.choice] === sa.choice;
  } else if (['blind-count', 'red-light', 'stop-on-target', 'grid-memory', 'spectrum', 'color-ghost', 'secret-sum'].includes(gameId)) {
    const distanceA = sa.score ?? Infinity;
    const distanceB = sb.score ?? Infinity;
    aWon = distanceA < distanceB;
    bWon = distanceB < distanceA;
  } else if (gameId === 'quick-quiz' || gameId === 'memory-pairs' || gameId === 'color-sequence') {
    const valueA = sa.score ?? 0;
    const valueB = sb.score ?? 0;
    aWon = valueA > valueB;
    bWon = valueB > valueA;
  } else {
    aWon = sa.score > sb.score;
    bWon = sb.score > sa.score;
  }

  if (aWon) match.scores[a]++;
  if (bWon) match.scores[b]++;
  if (!aWon && !bWon) detail = 'Empate';
  else detail = aWon ? 'Jogador A vence' : 'Jogador B vence';
  round.resolved = {
    winnerId: aWon ? a : bWon ? b : null,
    values: { [a]: sa, [b]: sb },
    detail,
  };
  match.lastResult = round.resolved;

  setTimeout(() => {
    if (!round.resolved) return;
    match.roundIndex++;
  }, 2500);
}

async function handleApi(req, res, pathname) {
  if (pathname === '/api/join' && req.method === 'POST') {
    const data = await body(req);
    const playerId = id('p_');
    const name = String(data.name || 'Jogador').trim().slice(0, 18) || 'Jogador';
    const player = { id: playerId, name, status: 'queue', matchId: null };
    players.set(playerId, player);
    queue.push(playerId);
    if (queue.length >= 2) {
      const a = players.get(queue.shift());
      const b = players.get(queue.shift());
      if (a && b) createMatch(a, b);
    }
    return json(res, 200, { playerId });
  }

  if (pathname.startsWith('/api/match/') && req.method === 'GET') {
    const playerId = pathname.split('/').pop();
    const player = players.get(playerId);
    if (!player) return json(res, 404, { error: 'Jogador não encontrado' });
    if (!player.matchId) return json(res, 200, { status: 'queue' });
    const match = matches.get(player.matchId);
    return json(res, 200, publicMatch(match, playerId));
  }

  if (pathname.startsWith('/api/submit/') && req.method === 'POST') {
    const playerId = pathname.split('/').pop();
    const player = players.get(playerId);
    if (!player?.matchId) return json(res, 404, { error: 'Partida não encontrada' });
    const match = matches.get(player.matchId);
    const round = match.rounds[match.roundIndex];
    if (!round || round.submissions[playerId]) return json(res, 409, { error: 'Ronda já submetida' });
    const data = await body(req);
    round.submissions[playerId] = data;
    resolveRound(match);
    return json(res, 200, publicMatch(match, playerId));
  }

  if (pathname === '/api/health') return json(res, 200, { ok: true, players: players.size, matches: matches.size });
  return json(res, 404, { error: 'Endpoint não encontrado' });
}

async function serveStatic(pathname, res) {
  const target = pathname === '/' ? join(PUBLIC_DIR, 'index.html') : join(PUBLIC_DIR, pathname);
  if (!target.startsWith(PUBLIC_DIR)) return json(res, 403, { error: 'Forbidden' });
  try {
    const info = await stat(target);
    if (!info.isFile()) throw new Error('Not found');
    const content = await readFile(target);
    res.writeHead(200, { 'Content-Type': mime[extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(content);
  } catch {
    json(res, 404, { error: 'Página não encontrada' });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url.pathname);
  return serveStatic(url.pathname, res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Tavernio online em http://localhost:${PORT}`);
});
