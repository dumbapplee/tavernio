import { LOCALES, dirFor, normalizeLocale, t } from '/copy.js';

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

function show(id) {
  screens.forEach((screen) => screen.classList.toggle('active', screen.id === id));
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (value != null) node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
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
  $('#sound').textContent = soundOn ? 'SFX' : 'OFF';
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
  select.replaceChildren(...LOCALES.map(([id, native]) => {
    const option = el('option', { value: id }, native);
    return option;
  }));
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

function coins() {
  const layer = el('div', { class: 'coins' });
  for (let i = 0; i < 14; i += 1) {
    const bit = el('i', {}, i % 2 ? '🪙' : '⭐');
    bit.style.left = `${8 + Math.random() * 84}%`;
    bit.style.animationDelay = `${Math.random() * 0.2}s`;
    layer.append(bit);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1100);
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
  if (round.id === 'blind-count') return;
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
  $('#playerName').textContent = playerName;
  $('#opponentName').textContent = match.opponentName;
  $('#playerScore').textContent = match.scores[playerId] || 0;
  const opponentId = Object.keys(match.scores).find((id) => id !== playerId);
  $('#opponentScore').textContent = match.scores[opponentId] || 0;
  $('#roundLabel').textContent = tr('round', { n: match.roundIndex + 1, total: match.roundCount });
  $('#playerScore').parentElement.classList.toggle('bump', false);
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
  let alive = () => lastKey === key && !sent;
  later(() => { alive = () => false; token.dead = true; });
  const still = () => !token.dead && lastKey === key;

  if (match.status === 'reveal') {
    renderReveal(match);
    return;
  }
  if (match.submitted) {
    $('#instruction').textContent = tr('sent');
    $('#gameTitle').textContent = match.round?.name || '';
    $('#gameArea').replaceChildren();
    setStatus(tr('waitingOther'));
    return;
  }
  renderRound(match.round, still);
}

function renderRound(round, alive) {
  $('#instruction').textContent = round.instruction;
  $('#gameTitle').textContent = round.name;
  $('#gameArea').replaceChildren();
  setStatus('');
  mountTimer(round, alive);
  const area = $('#gameArea');
  const games = {
    'color-ghost': colorGhost,
    'blind-count': blindCount,
    'stop-on-target': stopTarget,
    'red-light': redLight,
    'color-sequence': colorSequence,
    'grid-memory': gridMemory,
    'memory-pairs': memoryPairs,
    'higher-lower': higherLower,
    'secret-sum': choiceQuestion,
    'count-objects': countObjects,
    'quick-quiz': choiceQuestion,
    spectrum,
    'complete-word': wordEntry,
    'emoji-puzzle': wordEntry,
    'rock-paper-scissors': rockPaperScissors,
    'dice-duel': readyRound,
    'high-cards': readyRound,
    'blind-auction': auction,
    'shortest-path': shortestPath,
  };
  (games[round.id] || unknown)(area, round, alive);
}

function colorGhost(area, round, alive) {
  const swatch = el('div', { class: 'swatch' });
  swatch.style.background = `hsl(${round.flash.h} ${round.flash.s}% ${round.flash.l}%)`;
  const caption = el('p', { class: 'note' }, tr('remember'));
  area.append(swatch, caption);
  after(2000, alive, () => {
    swatch.remove();
    caption.textContent = tr('gone');
    const preview = el('i', { class: 'preview' });
    const hue = el('input', { type: 'range', min: '0', max: '360', value: '0' });
    const sat = el('input', { type: 'range', min: '0', max: '100', value: '40' });
    const light = el('input', { type: 'range', min: '0', max: '100', value: '50' });
    const paint = () => {
      preview.style.background = `hsl(${hue.value} ${sat.value}% ${light.value}%)`;
    };
    [hue, sat, light].forEach((input) => input.addEventListener('input', paint));
    paint();
    const button = el('button', { class: 'slab', type: 'button' }, tr('thisOne'));
    button.addEventListener('click', () => submit({ h: Number(hue.value), s: Number(sat.value), l: Number(light.value) }));
    area.append(
      el('div', { class: 'preview-row' }, preview, el('span', {}, tr('yourColor'))),
      el('label', { class: 'slider-row' }, el('span', {}, tr('hue')), hue),
      el('label', { class: 'slider-row' }, el('span', {}, tr('sat')), sat),
      el('label', { class: 'slider-row' }, el('span', {}, tr('light')), light),
      button,
    );
  });
}

function blindCount(area, round, alive) {
  const seconds = (round.targetMs / 1000).toFixed(3);
  const readout = el('div', { class: 'target-block' }, el('span', {}, tr('timeToCount')), el('strong', {}, seconds), el('span', {}, tr('seconds')));
  const button = el('button', { class: 'slab', type: 'button' }, '3');
  button.disabled = true;
  area.append(readout, button);
  let start = 0;
  const arm = () => {
    if (!alive()) return;
    button.disabled = false;
    button.textContent = tr('tap');
    start = performance.now();
  };
  after(700, alive, () => { button.textContent = '2'; });
  after(1400, alive, () => { button.textContent = '1'; });
  after(2100, alive, arm);
  const tap = () => {
    if (!start || !alive()) return;
    const elapsed = performance.now() - start;
    readout.querySelector('strong').textContent = (elapsed / 1000).toFixed(3);
    readout.querySelector('span').textContent = tr('stoppedAt');
    submit({ elapsedMs: elapsed });
  };
  button.addEventListener('click', tap);
  bindKey(alive, tap);
}

function stopTarget(area, round, alive) {
  const readout = el('div', { class: 'target-block' }, el('span', {}, tr('visibleMark')), el('strong', {}, String(round.target)));
  const lane = el('div', { class: 'lane' });
  const mark = el('div', { class: 'lane-mark' });
  mark.style.left = `${round.target}%`;
  const needle = el('div', { class: 'lane-needle' });
  lane.append(mark, needle);
  const button = el('button', { class: 'slab', type: 'button' }, tr('stop'));
  area.append(readout, lane, button);
  let pos = 0;
  let dir = 1;
  let last = performance.now();
  let frame = 0;
  let stopped = false;
  const loop = (now) => {
    if (!alive() || stopped) return;
    const dt = Math.min(40, now - last);
    last = now;
    pos += dir * (dt / 1300) * 100;
    if (pos >= 100) { pos = 100; dir = -1; }
    if (pos <= 0) { pos = 0; dir = 1; }
    needle.style.left = `${pos}%`;
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  later(() => cancelAnimationFrame(frame));
  const stop = () => {
    stopped = true;
    submit({ position: pos });
  };
  button.addEventListener('click', stop);
  bindKey(alive, stop);
}

function redLight(area, round, alive) {
  const pad = el('button', { class: 'lightpad wait', type: 'button' }, tr('wait'));
  area.append(pad);
  const goAt = performance.now() + round.delayMs;
  let gone = 0;
  const timer = setInterval(() => {
    if (!alive()) {
      clearInterval(timer);
      return;
    }
    if (performance.now() >= goAt && !gone) {
      gone = performance.now();
      pad.classList.replace('wait', 'go');
      pad.textContent = tr('go');
    }
  }, 16);
  later(() => clearInterval(timer));
  const tap = () => {
    clearInterval(timer);
    if (!gone) submit({ early: true, elapsedMs: 0 });
    else submit({ early: false, elapsedMs: performance.now() - gone });
  };
  pad.addEventListener('click', tap);
  bindKey(alive, tap);
}

function colorSequence(area, round, alive) {
  const note = el('p', { class: 'note' }, tr('look'));
  const keys = round.colors.map((color) => {
    const button = el('button', { class: 'color-key', type: 'button' }, color.name);
    button.style.background = color.hex;
    button.disabled = true;
    return button;
  });
  area.append(note, el('div', { class: 'color-grid' }, keys));
  let step = 0;
  const play = (index) => {
    if (!alive()) return;
    if (index >= round.sequence.length) {
      note.textContent = tr('repeat');
      keys.forEach((key) => { key.disabled = false; });
      return;
    }
    const key = keys[round.sequence[index]];
    key.classList.add('lit');
    after(560, alive, () => {
      key.classList.remove('lit');
      after(180, alive, () => play(index + 1));
    });
  };
  after(400, alive, () => play(0));
  const started = performance.now();
  keys.forEach((key, index) => key.addEventListener('click', () => {
    if (keys[0].disabled) return;
    const expected = round.sequence[step];
    key.classList.add('lit');
    setTimeout(() => key.classList.remove('lit'), 160);
    if (index !== expected) {
      submit({ correct: step, elapsed: performance.now() - started });
      return;
    }
    step += 1;
    if (step === round.sequence.length) submit({ correct: step, elapsed: performance.now() - started });
  }));
}

function gridMemory(area, round, alive) {
  const note = el('p', { class: 'note' }, tr('memorize', { n: round.count }));
  const picked = new Set();
  const confirm = el('button', { class: 'slab', type: 'button' }, tr('confirm'));
  confirm.disabled = true;
  const buttons = Array.from({ length: 16 }, (_, index) => {
    const button = el('button', { class: round.cells.includes(index) ? 'cell on' : 'cell', type: 'button' });
    button.disabled = true;
    return button;
  });
  area.append(note, el('div', { class: 'board' }, buttons));
  after(2400, alive, () => {
    note.textContent = tr('markTiles', { n: round.count });
    buttons.forEach((button, index) => {
      button.className = 'cell';
      button.disabled = false;
      button.addEventListener('click', () => {
        if (picked.has(index)) {
          picked.delete(index);
          button.classList.remove('hit');
        } else if (picked.size < round.count) {
          picked.add(index);
          button.classList.add('hit');
        }
        note.textContent = `${picked.size}/${round.count}`;
        confirm.disabled = picked.size !== round.count;
      });
    });
    confirm.addEventListener('click', () => submit({ cells: [...picked] }));
    area.append(confirm);
  });
}

function memoryPairs(area, round, alive) {
  const note = el('p', { class: 'note' }, tr('pairs', { n: 0 }));
  let open = [];
  let pairs = 0;
  let locked = false;
  const started = performance.now();
  const buttons = round.cards.map((card, index) => {
    const label = card.label || card;
    const pair = card.pair || label;
    const button = el('button', { class: 'card', type: 'button', 'data-index': String(index), 'data-pair': pair }, '?');
    button.addEventListener('click', () => {
      if (locked || button.classList.contains('open') || button.classList.contains('gone')) return;
      button.textContent = label;
      button.classList.add('open');
      open.push(button);
      if (open.length < 2) return;
      const [first, second] = open;
      open = [];
      if (first.dataset.pair === second.dataset.pair) {
        pairs += 1;
        note.textContent = tr('pairs', { n: pairs });
        first.classList.add('gone');
        second.classList.add('gone');
        if (pairs === 8) submit({ pairs, elapsed: performance.now() - started });
        return;
      }
      locked = true;
      after(550, alive, () => {
        first.textContent = '?';
        second.textContent = '?';
        first.classList.remove('open');
        second.classList.remove('open');
        locked = false;
      });
    });
    return button;
  });
  const done = el('button', { class: 'slab', type: 'button' }, tr('closeRound'));
  done.addEventListener('click', () => submit({ pairs, elapsed: performance.now() - started }));
  area.append(note, el('div', { class: 'cards' }, buttons), done);
}

async function higherLower(area, round, alive) {
  const note = el('p', { class: 'note' }, tr('tries', { n: round.maxGuesses }));
  const input = el('input', { type: 'number', min: '1', max: '100', inputmode: 'numeric', placeholder: '1–100' });
  const button = el('button', { class: 'choice', type: 'button' }, tr('try'));
  const log = el('ol', { class: 'guess-log' });
  area.append(note, el('div', { class: 'inline' }, input, button), log);
  input.focus();
  const guess = async () => {
    if (!alive()) return;
    button.disabled = true;
    try {
      const result = await api(`/api/act/${playerId}`, { method: 'POST', body: JSON.stringify({ guess: input.value }) });
      if (!alive()) return;
      const word = result.hint === 'higher' ? tr('higher') : result.hint === 'lower' ? tr('lower') : tr('exact');
      log.append(el('li', {}, `${input.value} · ${word}`));
      note.textContent = result.done
        ? (result.found ? tr('foundIn', { n: result.count }) : tr('outOfGuesses'))
        : tr('ofTries', { n: result.count, max: round.maxGuesses });
      if (result.done) {
        sent = true;
        lock();
        setStatus(tr('waitingOther'));
        return;
      }
      button.disabled = false;
      input.focus();
      input.select();
    } catch (error) {
      button.disabled = false;
      note.textContent = error.message;
    }
  };
  button.addEventListener('click', guess);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') guess();
  });
}

function choiceQuestion(area, round, alive) {
  const started = performance.now();
  const buttons = round.choices.map((choice, index) => {
    const button = el('button', { class: 'choice', type: 'button' }, String(choice));
    button.addEventListener('click', () => {
      if (!alive()) return;
      submit({ choice: index, elapsed: performance.now() - started });
    });
    return button;
  });
  area.append(el('p', { class: 'prompt' }, round.prompt), el('div', { class: 'choice-list' }, buttons));
}

function countObjects(area, round, alive) {
  const box = el('div', { class: 'dotbox' });
  round.dots.forEach((dot) => {
    const mark = el('i', { class: 'dot' });
    mark.style.left = `${dot.x}%`;
    mark.style.top = `${dot.y}%`;
    box.append(mark);
  });
  area.append(box);
  after(2200, alive, () => {
    box.remove();
    const input = el('input', { type: 'number', min: '0', inputmode: 'numeric', placeholder: tr('howMany') });
    const button = el('button', { class: 'slab', type: 'button' }, tr('confirm'));
    const send = () => submit({ guess: Number(input.value) });
    button.addEventListener('click', send);
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') send(); });
    area.append(el('p', { class: 'note' }, tr('dotsGone')), input, button);
    input.focus();
  });
}

function spectrum(area, round) {
  const input = el('input', { class: 'spectrum', type: 'range', min: '0', max: '100', value: '50' });
  const button = el('button', { class: 'slab', type: 'button' }, tr('mark'));
  button.addEventListener('click', () => submit({ position: Number(input.value) }));
  area.append(
    el('p', { class: 'prompt' }, round.word),
    el('div', { class: 'ends' }, el('span', {}, round.left), el('span', {}, round.right)),
    input,
    button,
  );
}

function wordEntry(area, round) {
  const started = performance.now();
  const clue = round.pattern
    ? el('p', { class: 'pattern' }, round.pattern)
    : el('p', { class: 'clue' }, round.clue);
  const input = el('input', { type: 'text', autocomplete: 'off', placeholder: tr('theWord'), lang: locale });
  const button = el('button', { class: 'slab', type: 'button' }, tr('send'));
  const hint = el('p', { class: 'note' }, tr('closeHint'));
  const send = () => submit({ text: input.value, elapsed: performance.now() - started });
  button.addEventListener('click', send);
  input.addEventListener('keydown', (event) => { if (event.key === 'Enter') send(); });
  area.append(clue, hint, input, button);
  input.focus();
}

function rockPaperScissors(area) {
  const names = [['rock', `✊ ${tr('rock')}`], ['paper', `✋ ${tr('paper')}`], ['scissors', `✌️ ${tr('scissors')}`]];
  area.append(el('div', { class: 'choice-list wide' }, names.map(([choice, label]) => {
    const button = el('button', { class: 'choice', type: 'button' }, label);
    button.addEventListener('click', () => submit({ choice }));
    return button;
  })));
}

function readyRound(area, round) {
  const button = el('button', { class: 'slab', type: 'button' }, round.id === 'dice-duel' ? tr('roll') : tr('flip'));
  button.addEventListener('click', () => submit({ ready: true }));
  area.append(button);
}

function auction(area) {
  const readout = el('strong', { class: 'bid' }, '50');
  const input = el('input', { type: 'range', min: '0', max: '100', value: '50' });
  input.addEventListener('input', () => { readout.textContent = input.value; });
  const button = el('button', { class: 'slab', type: 'button' }, tr('offer'));
  button.addEventListener('click', () => submit({ bid: Number(input.value) }));
  area.append(el('span', { class: 'note' }, tr('yourBid')), readout, input, button);
}

function shortestPath(area, round, alive) {
  const note = el('p', { class: 'note' }, tr('steps', { n: 0 }));
  const path = [round.start];
  const buttons = Array.from({ length: round.size * round.size }, (_, index) => el('button', { class: 'cell', type: 'button' }));
  const paint = () => {
    buttons.forEach((button, index) => {
      button.className = 'cell';
      button.textContent = '';
      if (round.blocks.includes(index)) button.classList.add('block');
      if (index === round.start) {
        button.classList.add('start');
        button.textContent = 'S';
      }
      if (index === round.end) {
        button.classList.add('end');
        button.textContent = 'E';
      }
      const step = path.indexOf(index);
      if (step > 0) {
        button.classList.add('step');
        button.textContent = String(step);
      }
    });
    note.textContent = tr('steps', { n: Math.max(0, path.length - 1) });
  };
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    if (!alive() || round.blocks.includes(index)) return;
    if (path.at(-1) === index && path.length > 1) {
      path.pop();
      paint();
      return;
    }
    const last = path.at(-1);
    const sameRow = Math.floor(index / round.size) === Math.floor(last / round.size);
    const sameCol = index % round.size === last % round.size;
    const adjacent = (Math.abs(index - last) === 1 && sameRow) || (Math.abs(index - last) === round.size && sameCol);
    if (!adjacent || path.includes(index)) return;
    path.push(index);
    paint();
    if (index === round.end) submit({ path: [...path] });
  }));
  paint();
  area.append(note, el('div', { class: 'path' }, buttons));
}

function unknown(area, round) {
  area.append(el('p', {}, round.name || ''));
}

function renderReveal(match) {
  const rev = match.reveal;
  const title = rev.outcome === 'you' ? tr('wonRound') : rev.outcome === 'them' ? tr('lostRound') : tr('tieRound');
  $('#instruction').textContent = '';
  $('#gameTitle').textContent = rev.game;
  $('#gameArea').replaceChildren(
    el('p', { class: 'reveal-title' }, title),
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
  $('#resultTitle').textContent = mine > theirs ? tr('youWon') : mine < theirs ? tr('youLost') : tr('draw');
  $('#result').querySelector('.board').classList.toggle('win', mine > theirs);
  $('#result').querySelector('.board').classList.toggle('lose', mine < theirs);
  $('#resultEyebrow').textContent = tr('against', { name: match.opponentName });
  if (mine > theirs) coins();
  $('#finalPlayer').textContent = mine;
  $('#finalOpponent').textContent = theirs;
  const words = { you: tr('shareWin'), them: tr('shareLose'), tie: tr('shareTie') };
  $('#roundResults').replaceChildren(...(match.history || []).map((row) => (
    el('div', { class: 'round-row' },
      el('div', {},
        el('span', {}, row.name),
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
