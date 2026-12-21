import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import crypto from 'node:crypto';
import { GAMES } from './src/games.js';
import { drawGames } from './src/draw.js';
import { botSubmission, createRound, decide, takeGuess, viewFor } from './src/rounds.js';
import { formatFact } from './src/labels.js';
import { normalizeLocale, t } from './public/copy.js';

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

async function readBody(req) {
  let data = '';
  for await (const chunk of req) data += chunk;
  try { return JSON.parse(data || '{}'); } catch { return {}; }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function current(match) {
  return match.rounds[match.roundIndex] || null;
}

function createMatch(playerA, playerB, games) {
  const matchId = id('m_');
  const seed = crypto.randomBytes(4).readUInt32BE(0);
  const picked = games?.length ? games : drawGames(seed, 3);
  const match = {
    id: matchId,
    players: [playerA.id, playerB.id],
    roundIndex: 0,
    phase: 'play',
    revealUntil: 0,
    rounds: picked.map((game, index) => createRound(game, (seed + index * 7919) >>> 0)),
    scores: { [playerA.id]: 0, [playerB.id]: 0 },
  };
  matches.set(matchId, match);
  for (const player of [playerA, playerB]) {
    clearTimeout(player.botTimer);
    player.matchId = matchId;
    player.status = 'in_match';
  }
  armRound(match);
  return match;
}

function armRound(match) {
  const round = current(match);
  if (!round) return;
  round.deadline = Date.now() + round.view.seconds * 1000 + 1500;
  for (const playerId of match.players) {
    if (players.get(playerId)?.bot) scheduleBot(match, playerId, round);
  }
}

function scheduleBot(match, botId, round) {
  if (round.view.id === 'higher-lower') {
    runBotGuesses(match, botId, round);
    return;
  }
  setTimeout(() => {
    if (current(match) !== round || match.phase !== 'play' || round.submissions[botId]) return;
    round.submissions[botId] = botSubmission(round);
    resolveIfReady(match);
  }, 800 + Math.floor(Math.random() * 1100));
}

async function runBotGuesses(match, botId, round) {
  let low = 1;
  let high = 100;
  const sloppy = Math.random() < 0.75;
  while (current(match) === round && match.phase === 'play' && !round.submissions[botId]) {
    await delay(420);
    if (current(match) !== round || match.phase !== 'play' || round.submissions[botId]) return;
    let guess = Math.floor((low + high) / 2);
    if (sloppy && Math.random() < 0.45) guess = low + Math.floor(Math.random() * (high - low + 1));
    guess = Math.max(1, Math.min(100, guess));
    const result = takeGuess(round, botId, guess);
    if (result.hint === 'higher') low = Math.min(high, guess + 1);
    if (result.hint === 'lower') high = Math.max(low, guess - 1);
    resolveIfReady(match);
  }
}

function resolveIfReady(match) {
  const round = current(match);
  if (!round || round.result || match.phase !== 'play') return;
  const [a, b] = match.players;
  if (!round.submissions[a] || !round.submissions[b]) return;
  const decision = decide(round, round.submissions[a], round.submissions[b], a, b);
  round.result = decision;
  if (decision.winnerId) match.scores[decision.winnerId] += 1;
  match.phase = 'reveal';
  match.revealUntil = Date.now() + 2800;
}

function advance(match) {
  match.roundIndex += 1;
  if (match.roundIndex >= match.rounds.length) {
    match.phase = 'done';
    return;
  }
  match.phase = 'play';
  armRound(match);
}

function tick(match) {
  if (!match || match.phase === 'done') return;
  if (match.phase === 'reveal') {
    if (Date.now() >= match.revealUntil) advance(match);
    return;
  }
  const round = current(match);
  if (!round?.deadline || Date.now() < round.deadline) return;
  for (const playerId of match.players) {
    if (!round.submissions[playerId]) round.submissions[playerId] = { miss: true };
  }
  resolveIfReady(match);
}

function historyFor(match, playerId, opponentId, locale) {
  return match.rounds.filter((round) => round.result).map((round) => ({
    name: t(locale, `game.${round.view.id}`),
    outcome: round.result.winnerId == null ? 'tie' : round.result.winnerId === playerId ? 'you' : 'them',
    yours: formatFact(round.result.facts[playerId], locale),
    theirs: formatFact(round.result.facts[opponentId], locale),
    target: round.result.target ? formatFact(round.result.target, locale) : null,
  }));
}

function publicMatch(match, playerId) {
  tick(match);
  const opponentId = match.players.find((entry) => entry !== playerId);
  const opponent = players.get(opponentId);
  const locale = playerLocale(playerId);
  const shared = {
    scores: match.scores,
    playerId,
    opponentName: opponent?.bot ? t(locale, 'houseName') : (opponent?.name || t(locale, 'guest')),
    roundCount: match.rounds.length,
    history: historyFor(match, playerId, opponentId, locale),
  };
  if (match.phase === 'done') return { ...shared, status: 'finished' };

  const round = current(match);
  const base = { ...shared, roundIndex: match.roundIndex, status: match.phase };
  if (match.phase === 'reveal' && round?.result) {
    const outcome = round.result.winnerId == null ? 'tie' : round.result.winnerId === playerId ? 'you' : 'them';
    return {
      ...base,
      reveal: {
        game: t(locale, `game.${round.view.id}`),
        outcome,
        yours: formatFact(round.result.facts[playerId], locale),
        theirs: formatFact(round.result.facts[opponentId], locale),
        target: round.result.target ? formatFact(round.result.target, locale) : null,
      },
    };
  }
  return {
    ...base,
    round: round ? viewFor(round, locale) : null,
    submitted: Boolean(round?.submissions[playerId]),
  };
}

function sweepQueue() {
  const now = Date.now();
  for (let i = queue.length - 1; i >= 0; i -= 1) {
    const player = players.get(queue[i]);
    if (!player || now - player.seen > 20000) queue.splice(i, 1);
  }
}

function tryPair() {
  sweepQueue();
  if (queue.length < 2) return false;
  const a = players.get(queue.shift());
  const b = players.get(queue.shift());
  if (!a || !b) return tryPair();
  createMatch(a, b);
  return true;
}

function playerLocale(playerId) {
  return normalizeLocale(players.get(playerId)?.locale || 'en');
}

function seatBot(player) {
  if (player.matchId) return;
  const index = queue.indexOf(player.id);
  if (index !== -1) queue.splice(index, 1);
  clearTimeout(player.botTimer);
  const bot = { id: id('b_'), name: 'The House', bot: true, seen: Date.now(), locale: 'en' };
  players.set(bot.id, bot);
  createMatch(player, bot, player.requested);
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  if (pathname === '/api/join' && req.method === 'POST') {
    const data = await readBody(req);
    const playerId = id('p_');
    const locale = normalizeLocale(data.locale);
    const name = String(data.name || '').trim().slice(0, 18) || t(locale, 'guest');
    const requested = Array.isArray(data.games)
      ? data.games.map((gameId) => GAMES.find((game) => game.id === gameId)).filter(Boolean).slice(0, 3)
      : [];
    const player = { id: playerId, name, locale, status: 'queue', matchId: null, seen: Date.now(), requested };
    players.set(playerId, player);
    if (data.bot) seatBot(player);
    else {
      queue.push(playerId);
      if (!tryPair()) player.botTimer = setTimeout(() => seatBot(player), 5000);
    }
    return json(res, 200, { playerId });
  }

  if (pathname.startsWith('/api/leave/') && req.method === 'POST') {
    const player = players.get(pathname.split('/').pop());
    if (player && !player.matchId) {
      clearTimeout(player.botTimer);
      const index = queue.indexOf(player.id);
      if (index !== -1) queue.splice(index, 1);
    }
    return json(res, 200, { ok: true });
  }

  if (pathname.startsWith('/api/match/') && req.method === 'GET') {
    const player = players.get(pathname.split('/').pop());
    if (!player) return json(res, 404, { error: t('en', 'err.player') });
    player.seen = Date.now();
    if (url.searchParams.get('lang')) player.locale = normalizeLocale(url.searchParams.get('lang'));
    if (!player.matchId) return json(res, 200, { status: 'queue' });
    const match = matches.get(player.matchId);
    if (!match) return json(res, 404, { error: t(player.locale, 'err.missing') });
    return json(res, 200, publicMatch(match, player.id));
  }

  if (pathname.startsWith('/api/act/') && req.method === 'POST') {
    const player = players.get(pathname.split('/').pop());
    const match = player?.matchId ? matches.get(player.matchId) : null;
    const round = match ? current(match) : null;
    if (!round || match.phase !== 'play' || round.view.id !== 'higher-lower') {
      return json(res, 409, { error: t(player?.locale || 'en', 'err.busy') });
    }
    const data = await readBody(req);
    const result = takeGuess(round, player.id, data.guess);
    if (result.error) return json(res, 400, { error: t(player.locale, result.error) });
    resolveIfReady(match);
    return json(res, 200, result);
  }

  if (pathname.startsWith('/api/submit/') && req.method === 'POST') {
    const player = players.get(pathname.split('/').pop());
    const match = player?.matchId ? matches.get(player.matchId) : null;
    const round = match ? current(match) : null;
    if (!round || match.phase !== 'play') return json(res, 404, { error: t(player?.locale || 'en', 'err.missing') });
    if (round.view.id === 'higher-lower') return json(res, 409, { error: t(player.locale, 'err.guesses') });
    if (round.submissions[player.id]) return json(res, 409, { error: t(player.locale, 'err.already') });
    const body = await readBody(req);
    body.locale = player.locale || 'en';
    round.submissions[player.id] = body;
    resolveIfReady(match);
    return json(res, 200, publicMatch(match, player.id));
  }

  if (pathname === '/api/health') return json(res, 200, { ok: true, players: players.size, matches: matches.size });
  return json(res, 404, { error: 'Not found' });
}

async function serveStatic(pathname, res) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const target = normalize(join(PUBLIC_DIR, relative));
  const root = PUBLIC_DIR.endsWith('/') ? PUBLIC_DIR : `${PUBLIC_DIR}/`;
  if (target !== PUBLIC_DIR && !target.startsWith(root)) return json(res, 403, { error: 'Forbidden' });
  try {
    const info = await stat(target);
    if (!info.isFile()) throw new Error('Not found');
    const content = await readFile(target);
    res.writeHead(200, {
      'Content-Type': mime[extname(target)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  } catch {
    json(res, 404, { error: 'Not found' });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  return serveStatic(url.pathname, res);
});

setInterval(() => {
  for (const match of matches.values()) tick(match);
}, 300);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Tavernio em http://localhost:${PORT}`);
});
