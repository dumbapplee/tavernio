import { LOCALES, dirFor, normalizeLocale, t } from '/copy.js';
import { el, gameIcon, renderers } from '/games.js';

const $ = (selector) => document.querySelector(selector);
const screens = [...document.querySelectorAll('.screen')];

let playerId = null;
let playerName = '';
let locale = 'en';
let soundOn = true;
let polling = null;
let lastKey = '';
let latestMatch = null;
let cleanups = [];
let sent = false;
let shownScores = { mine: 0, theirs: 0 };

function show(id) {
  screens.forEach((screen) => screen.classList.toggle('active', screen.id === id));
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Error');
  return data;
}

function setStatus(text) {
  $('#statusLine').textContent = text || '';
}

function tr(key, vars) {
  return t(locale, key, vars);
}

function applyChrome() {
  document.documentElement.lang = locale;
  document.documentElement.dir = dirFor(locale);
  $('#langLabel').textContent = tr('language');
  $('#homeTitle').textContent = tr('tagline');
  $('#homeLede').textContent = tr('blurb');
  $('#nameLabel').textContent = tr('name');
  $('#name').placeholder = tr('namePh');
  $('#sitBtn').textContent = tr('sit');
  $('#house').textContent = tr('house');
  $('#queueTitle').textContent = tr('waiting');
  $('#cancel').textContent = tr('cancel');
  $('#share').textContent = tr('copy');
  $('#again').textContent = tr('again');
  $('#sound').setAttribute('aria-label', soundOn ? tr('soundOn') : tr('soundOff'));
  $('#sound').setAttribute('aria-pressed', String(soundOn));
  $('#sound').textContent = soundOn ? '🔊' : '🔇';
}

function savedLocale() {
  try { return localStorage.getItem('tavernio-lang') || ''; } catch { return ''; }
}

function setLocale(next) {
  locale = normalizeLocale(next);
  try { localStorage.setItem('tavernio-lang', locale); } catch { /* ignore */ }
  applyChrome();
}

function fillLanguages() {
  const select = $('#lang');
  select.replaceChildren(...LOCALES.map(([id, native]) => el('option', { value: id }, native)));
  select.value = locale;
  select.addEventListener('change', () => setLocale(select.value));
}

function blip(freq = 520) {
  if (!soundOn) return;
  try {
    const ctx = blip.ctx || new AudioContext();
    blip.ctx = ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.04;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.stop(ctx.currentTime + 0.13);
  } catch { /* ignore */ }
}

function confetti() {
  const layer = el('div', { class: 'confetti' });
  const bits = ['🍺', '🪙', '⭐', '🎉', '🍻'];
  for (let i = 0; i < 26; i += 1) {
    const bit = el('i', {}, bits[i % bits.length]);
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.animationDelay = `${Math.random() * 0.4}s`;
    bit.style.setProperty('--drift', `${Math.random() * 120 - 60}px`);
    layer.append(bit);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 2200);
}

function cleanup() {
  for (const fn of cleanups) fn();
  cleanups = [];
}

function later(fn) {
  cleanups.push(fn);
}

function after(ms, alive, fn) {
  const timer = setTimeout(() => {
    if (alive()) fn();
  }, ms);
  later(() => clearTimeout(timer));
}

function bindKey(alive, fn) {
  const handler = (event) => {
    if (!alive() || event.target.matches('input, textarea')) return;
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    fn();
  };
  window.addEventListener('keydown', handler);
  later(() => window.removeEventListener('keydown', handler));
}

function mountTimer(round, alive) {
  const bar = el('div', { class: 'timebar' }, el('span'));
  const fill = bar.firstChild;
  const start = performance.now();
  const limit = round.seconds * 1000;
  const timer = setInterval(() => {
    if (!alive()) {
      clearInterval(timer);
      return;
    }
    const progress = Math.min(1, (performance.now() - start) / limit);
    fill.style.transform = `scaleX(${1 - progress})`;
    fill.classList.toggle('hurry', progress > 0.7);
    if (progress >= 1) clearInterval(timer);
  }, 50);
  later(() => clearInterval(timer));
  $('#gameArea').before(bar);
  later(() => bar.remove());
}

function lock() {
  $('#gameArea').querySelectorAll('button, input').forEach((node) => {
    node.disabled = true;
  });
}

function submit(value) {
  if (sent) return;
  sent = true;
  lock();
  setStatus(tr('waitingOther'));
  blip(440);
  api(`/api/submit/${playerId}`, { method: 'POST', body: JSON.stringify(value) }).catch((error) => {
    setStatus(error.message);
  });
}

function savedName() {
  try { return localStorage.getItem('tavernio-name') || ''; } catch { return ''; }
}

$('#name').value = savedName();
locale = normalizeLocale(savedLocale() || navigator.language);
soundOn = localStorage.getItem('tavernio-sound') !== 'off';
fillLanguages();
applyChrome();
$('#sound').addEventListener('click', () => {
  soundOn = !soundOn;
  try { localStorage.setItem('tavernio-sound', soundOn ? 'on' : 'off'); } catch { /* ignore */ }
  applyChrome();
  blip(660);
});
$('#sit').addEventListener('submit', (event) => {
  event.preventDefault();
  join(false);
});
$('#house').addEventListener('click', () => join(true));
$('#again').addEventListener('click', () => join(false));
$('#cancel').addEventListener('click', leave);
$('#brand').addEventListener('click', leave);

async function leave() {
  if (polling) clearInterval(polling);
  if (playerId) await api(`/api/leave/${playerId}`, { method: 'POST', body: '{}' }).catch(() => {});
  location.reload();
}

async function join(bot) {
  if (polling) clearInterval(polling);
  playerName = $('#name').value.trim().slice(0, 18) || tr('guest');
  try { localStorage.setItem('tavernio-name', playerName); } catch { /* ignore */ }
  show('queue');
  $('#queueTitle').textContent = tr('waiting');
  $('#queueCopy').textContent = bot ? tr('waitingBot') : tr('waitingHuman');
  lastKey = '';
  shownScores = { mine: 0, theirs: 0 };
  try {
    const joined = await api('/api/join', { method: 'POST', body: JSON.stringify({ name: playerName, bot, locale }) });
    playerId = joined.playerId;
    polling = setInterval(poll, 400);
  } catch (error) {
    $('#queueCopy').textContent = error.message;
  }
}

async function poll() {
  if (!playerId) return;
  try {
    const match = await api(`/api/match/${playerId}?lang=${encodeURIComponent(locale)}`);
    if (match.status === 'queue') return;
    latestMatch = match;
    if (match.status === 'finished') {
      clearInterval(polling);
      renderFinal(match);
      return;
    }
    renderMatch(match);
  } catch (error) {
    console.error(error);
  }
}

function updateScores(match) {
  const opponentId = Object.keys(match.scores).find((id) => id !== playerId);
  const mine = match.scores[playerId] || 0;
  const theirs = match.scores[opponentId] || 0;
  $('#playerName').textContent = playerName;
  $('#opponentName').textContent = match.opponentName;
  $('#playerScore').textContent = mine;
  $('#opponentScore').textContent = theirs;
  if (mine > shownScores.mine) bump($('#playerScore').closest('.chip'));
  if (theirs > shownScores.theirs) bump($('#opponentScore').closest('.chip'));
  shownScores = { mine, theirs };
  $('#roundLabel').textContent = tr('round', { n: match.roundIndex + 1, total: match.roundCount });
  renderPips(match);
}

function renderPips(match) {
  const history = match.history || [];
  const pips = Array.from({ length: match.roundCount }, (_, index) => {
    const row = history[index];
    if (row) return el('i', { class: `pip ${row.outcome}` });
    return el('i', { class: index === match.roundIndex ? 'pip now' : 'pip' });
  });
  $('#pips').replaceChildren(...pips);
}

function bump(node) {
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
}

function renderMatch(match) {
  const key = `${match.status}:${match.roundIndex}`;
  show('game');
  updateScores(match);
  if (key === lastKey) return;
  lastKey = key;
  cleanup();
  sent = false;
  const token = {};
  later(() => { token.dead = true; });
  const still = () => !token.dead && lastKey === key;

  if (match.status === 'reveal') {
    renderReveal(match);
    return;
  }
  if (match.submitted) {
    $('#instruction').textContent = tr('sent');
    $('#gameTitle').textContent = match.round ? `${gameIcon(match.round.id)} ${match.round.name}` : '';
    $('#gameArea').replaceChildren();
    setStatus(tr('waitingOther'));
    return;
  }
  renderRound(match.round, still);
}

function renderRound(round, alive) {
  const area = $('#gameArea');
  $('#instruction').textContent = round.instruction;
  $('#gameTitle').textContent = `${gameIcon(round.id)} ${round.name}`;
  area.replaceChildren();
  setStatus('');
  mountTimer(round, alive);
  const ctx = {
    tr,
    locale,
    alive,
    later,
    after: (ms, fn) => after(ms, alive, fn),
    bindKey: (fn) => bindKey(alive, fn),
    submit,
    blip,
  };
  const render = renderers[round.id];
  if (render) render(area, round, ctx);
  else area.append(el('p', {}, round.name));
}

function renderReveal(match) {
  const rev = match.reveal;
  const title = rev.outcome === 'you' ? tr('wonRound') : rev.outcome === 'them' ? tr('lostRound') : tr('tieRound');
  $('#instruction').textContent = '';
  $('#gameTitle').textContent = `${gameIcon(rev.id)} ${rev.game}`;
  $('#gameArea').replaceChildren(
    el('p', { class: `reveal-title ${rev.outcome}` }, title),
    el('div', { class: 'reveal-row' }, el('span', {}, tr('you')), el('b', {}, rev.yours)),
    el('div', { class: 'reveal-row' }, el('span', {}, match.opponentName), el('b', {}, rev.theirs)),
    rev.target ? el('div', { class: 'reveal-row target' }, el('span', {}, tr('target')), el('b', {}, rev.target)) : null,
  );
  setStatus(tr('next'));
  blip(rev.outcome === 'you' ? 720 : 280);
}

function renderFinal(match) {
  cleanup();
  show('result');
  const opponentId = Object.keys(match.scores).find((id) => id !== playerId);
  const mine = match.scores[playerId] || 0;
  const theirs = match.scores[opponentId] || 0;
  const board = $('#result').querySelector('.board');
  $('#resultTitle').textContent = mine > theirs ? tr('youWon') : mine < theirs ? tr('youLost') : tr('draw');
  board.classList.toggle('win', mine > theirs);
  board.classList.toggle('lose', mine < theirs);
  $('#verdict').textContent = mine > theirs ? '🏆' : mine < theirs ? '💀' : '🤝';
  $('#resultEyebrow').textContent = tr('against', { name: match.opponentName });
  if (mine > theirs) confetti();
  $('#finalPlayer').textContent = mine;
  $('#finalOpponent').textContent = theirs;
  const words = { you: tr('shareWin'), them: tr('shareLose'), tie: tr('shareTie') };
  $('#roundResults').replaceChildren(...(match.history || []).map((row) => (
    el('div', { class: 'round-row' },
      el('div', {},
        el('span', {}, `${gameIcon(row.id)} ${row.name}`),
        el('small', {}, [row.yours, row.theirs].filter(Boolean).join(' · ')),
      ),
      el('b', { class: row.outcome }, words[row.outcome]),
    )
  )));
}

$('#share').addEventListener('click', async () => {
  const match = latestMatch;
  if (!match) return;
  const lines = (match.history || []).map((row) => {
    const word = row.outcome === 'you' ? tr('shareWin') : row.outcome === 'them' ? tr('shareLose') : tr('shareTie');
    return `${row.name}: ${word}`;
  });
  const text = [`Tavernio ${$('#finalPlayer').textContent}–${$('#finalOpponent').textContent} ${tr('against', { name: match.opponentName })}`, ...lines].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    $('#share').textContent = tr('copied');
  } catch {
    $('#share').textContent = tr('copyFail');
  }
});
