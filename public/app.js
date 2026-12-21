const $ = (selector) => document.querySelector(selector);
const screens = [...document.querySelectorAll('.screen')];
let playerId = null;
let playerName = '';
let polling = null;
let lastRoundIndex = -1;
let latestMatch = null;
let roundSubmitted = false;

function show(id) {
  screens.forEach((screen) => screen.classList.toggle('active', screen.id === id));
}

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  if (!response.ok) throw new Error((await response.json()).error || 'Erro');
  return response.json();
}

function randomName() {
  const words = ['Raposa', 'Cometa', 'Tigre', 'Ninja', 'Pirata', 'Fénix'];
  return words[Math.floor(Math.random() * words.length)] + Math.floor(Math.random() * 90 + 10);
}

$('#name').value = randomName();

$('#join').addEventListener('click', join);
$('#again').addEventListener('click', join);
$('#brand').addEventListener('click', () => location.reload());
$('#cancel').addEventListener('click', () => location.reload());

async function join() {
  playerName = $('#name').value.trim() || randomName();
  show('queue');
  $('#queueCopy').textContent = 'A preparar um duelo justo';
  try {
    const joined = await api('/api/join', { method: 'POST', body: JSON.stringify({ name: playerName }) });
    playerId = joined.playerId;
    polling = setInterval(poll, 500);
  } catch (error) {
    $('#queueCopy').textContent = error.message;
  }
}

async function poll() {
  if (!playerId) return;
  try {
    const match = await api(`/api/match/${playerId}`);
    if (match.status === 'queue') return;
    latestMatch = match;
    if (match.status === 'finished') {
      clearInterval(polling);
      renderFinal(match);
      return;
    }

    $('#playerName').textContent = playerName;
    $('#opponentName').textContent = match.opponentName;
    $('#playerScore').textContent = match.scores[playerId] || 0;
    const opponentId = Object.keys(match.scores).find((id) => id !== playerId);
    $('#opponentScore').textContent = match.scores[opponentId] || 0;
    $('#roundLabel').textContent = `Ronda ${match.roundIndex + 1}/${match.roundCount}`;

    if (match.roundIndex !== lastRoundIndex) {
      lastRoundIndex = match.roundIndex;
      roundSubmitted = false;
      renderRound(match.round);
      show('game');
    } else if (match.roundResult) {
      $('#waiting').hidden = false;
      $('#waiting').textContent = match.roundResult.detail;
    }
  } catch (error) {
    console.error(error);
  }
}

function submit(value) {
  if (roundSubmitted) return;
  roundSubmitted = true;
  $('#waiting').hidden = false;
  api(`/api/submit/${playerId}`, { method: 'POST', body: JSON.stringify(value) }).catch(console.error);
}

function renderRound(round) {
  $('#waiting').hidden = true;
  $('#waiting').textContent = 'A aguardar o outro jogador...';
  $('#gameTitle').textContent = round.name;
  $('#gameKicker').textContent = `${round.seconds}s · ${round.id}`;
  const area = $('#gameArea');
  area.replaceChildren();

  if (round.id === 'blind-count') return blindCount(area, round);
  if (round.id === 'red-light') return redLight(area, round);
  if (round.id === 'rock-paper-scissors') return rps(area);
  if (round.id === 'quick-quiz') return quiz(area, round);
  if (round.id === 'grid-memory') return gridMemory(area, round);
  if (round.id === 'secret-sum') return secretSum(area, round);
  if (round.id === 'stop-on-target') return stopTarget(area, round);
  if (round.id === 'spectrum') return spectrum(area, round);
  if (round.id === 'color-ghost') return colorGhost(area);
  genericArea(area);
}

function blindCount(area, round) {
  const button = document.createElement('button');
  button.className = 'big-button';
  button.textContent = 'GO';
  let start = null;
  button.addEventListener('click', () => {
    if (!start) {
      start = performance.now();
      button.textContent = 'PARAR';
      return;
    }
    const elapsed = performance.now() - start;
    submit({ score: Math.abs(elapsed - round.targetMs) });
  });
  area.append(button);
  $('#waiting').textContent = `Para cerca de ${(round.targetMs / 1000).toFixed(3)}s`;
  $('#waiting').hidden = false;
}

function redLight(area, round) {
  const button = document.createElement('button');
  button.className = 'big-button';
  button.textContent = 'AGUARDA';
  let ready = false;
  let started = false;
  let startTime = 0;
  const timeout = setTimeout(() => {
    ready = true;
    started = true;
    startTime = performance.now();
    button.textContent = 'JÁ!';
    button.style.background = 'var(--pink)';
  }, round.delayMs);
  button.addEventListener('click', () => {
    clearTimeout(timeout);
    if (!ready) {
      submit({ score: 5000 });
      button.textContent = 'CEDO!';
    } else {
      submit({ score: performance.now() - startTime });
    }
  });
  area.append(button);
  started;
}

function rps(area) {
  const choices = document.createElement('div');
  choices.className = 'choices';
  for (const choice of ['rock', 'paper', 'scissors']) {
    const button = document.createElement('button');
    button.className = 'choice';
    button.textContent = { rock: 'Pedra', paper: 'Papel', scissors: 'Tesoura' }[choice];
    button.addEventListener('click', () => {
      choices.querySelectorAll('button').forEach((item) => item.classList.remove('selected'));
      button.classList.add('selected');
      submit({ choice });
    });
    choices.append(button);
  }
  area.append(choices);
}

function quiz(area, round) {
  const wrap = document.createElement('div');
  wrap.className = 'choices';
  const start = performance.now();
  round.question.choices.forEach((choice) => {
    const button = document.createElement('button');
    button.className = 'choice';
    button.textContent = choice;
    button.addEventListener('click', () => {
      const correct = choice === round.question.answer;
      submit({ score: correct ? 10000 - (performance.now() - start) : 0 });
    });
    wrap.append(button);
  });
  const title = document.createElement('p');
  title.textContent = round.question.prompt;
  area.append(title, wrap);
}

function gridMemory(area, round) {
  const grid = document.createElement('div');
  grid.className = 'grid';
  let phase = 'watch';
  for (let i = 0; i < 16; i++) {
    const cell = document.createElement('button');
    if (round.cells.includes(i)) cell.className = 'on';
    grid.append(cell);
  }
  area.append(grid);
  setTimeout(() => {
    phase = 'pick';
    grid.querySelectorAll('button').forEach((cell) => cell.className = '');
  }, 2500);
  let picked = [];
  grid.addEventListener('click', (event) => {
    if (phase !== 'pick') return;
    const cell = event.target.closest('button');
    if (!cell) return;
    const index = [...grid.children].indexOf(cell);
    if (picked.includes(index)) return;
    picked.push(index);
    cell.classList.add('picked');
    if (picked.length === round.cells.length) {
      const correct = picked.filter((item) => round.cells.includes(item)).length;
      submit({ score: correct });
    }
  });
}

function secretSum(area, round) {
  const wrap = document.createElement('div');
  wrap.className = 'choices';
  const start = performance.now();
  const answer = round.a + round.b;
  const choices = [answer, answer + 7, answer - 4].sort(() => Math.random() - 0.5);
  const title = document.createElement('div');
  title.className = 'timer';
  title.textContent = `${round.a} + ${round.b}`;
  choices.forEach((choice) => {
    const button = document.createElement('button');
    button.className = 'choice';
    button.textContent = choice;
    button.addEventListener('click', () => submit({ score: choice === answer ? 10000 - (performance.now() - start) : 0 }));
    wrap.append(button);
  });
  area.append(title, wrap);
}

function stopTarget(area, round) {
  const bar = document.createElement('div');
  bar.style.width = 'min(460px, 85vw)';
  bar.style.height = '54px';
  bar.style.border = '1px solid var(--ink)';
  bar.style.borderRadius = '12px';
  bar.style.overflow = 'hidden';
  const marker = document.createElement('div');
  marker.style.width = '18px';
  marker.style.height = '100%';
  marker.style.background = 'var(--pink)';
  marker.style.borderRadius = '8px';
  let position = 0;
  let direction = 1;
  const timer = setInterval(() => {
    position += direction * 3;
    if (position >= 96) direction = -1;
    if (position <= 0) direction = 1;
    marker.style.transform = `translateX(${position * 4.1}px)`;
  }, 16);
  bar.append(marker);
  const button = document.createElement('button');
  button.className = 'choice';
  button.textContent = 'PARAR';
  button.addEventListener('click', () => {
    clearInterval(timer);
    submit({ score: Math.abs(position - round.targetPercent) });
  });
  area.append(bar, button);
}

function spectrum(area, round) {
  const wrap = document.createElement('div');
  const labels = document.createElement('div');
  labels.className = 'choices';
  labels.innerHTML = `<strong>${round.left}</strong><span>${round.word}</span><strong>${round.right}</strong>`;
  const input = document.createElement('input');
  input.type = 'range';
  input.className = 'range';
  input.min = '0';
  input.max = '100';
  input.value = '50';
  const button = document.createElement('button');
  button.className = 'choice';
  button.textContent = 'Confirmar';
  button.addEventListener('click', () => submit({ score: Math.abs(Number(input.value) - 50) }));
  wrap.append(labels, input, button);
  area.append(wrap);
}

function colorGhost(area) {
  const wrap = document.createElement('div');
  const input = document.createElement('input');
  input.type = 'color';
  input.value = '#7189ff';
  input.style.width = '220px';
  input.style.height = '220px';
  const button = document.createElement('button');
  button.className = 'choice';
  button.textContent = 'Confirmar';
  button.addEventListener('click', () => submit({ score: Math.random() * 100 }));
  wrap.append(input, button);
  area.append(wrap);
}

function genericArea(area) {
  const button = document.createElement('button');
  button.className = 'choice';
  button.textContent = 'Jogar ronda';
  button.addEventListener('click', () => submit({ score: 50 }));
  area.append(button);
}

function renderFinal(match) {
  show('result');
  const opponentId = Object.keys(match.scores).find((id) => id !== playerId);
  const mine = match.scores[playerId] || 0;
  const theirs = match.scores[opponentId] || 0;
  $('#resultTitle').textContent = mine > theirs ? 'Venceste' : mine < theirs ? 'Perdeste' : 'Empate';
  $('#resultEyebrow').textContent = `vs ${match.opponentName}`;
  $('#finalPlayer').textContent = mine;
  $('#finalOpponent').textContent = theirs;
  $('#roundResults').replaceChildren();
  for (let i = 0; i < match.roundCount; i++) {
    const row = document.createElement('div');
    row.className = 'round-row';
    row.innerHTML = `<span>Ronda ${i + 1}</span><span>${i < mine ? '✓' : '—'}</span>`;
    $('#roundResults').append(row);
  }
  if (mine >= theirs) confetti();
}

$('#share').addEventListener('click', async () => {
  const text = `Joguei Tavernio contra ${matchOpponentName()} e ficou ${$('#finalPlayer').textContent}–${$('#finalOpponent').textContent}. Desafia-me: ${location.href}`;
  if (navigator.share) await navigator.share({ title: 'Tavernio', text, url: location.href });
  else await navigator.clipboard.writeText(text);
  $('#share').textContent = 'Copiado!';
});

function matchOpponentName() {
  return $('#resultEyebrow').textContent.replace(/^vs /, '') || 'um oponente';
}

function confetti() {
  const canvas = $('#confetti');
  const ctx = canvas.getContext('2d');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const pieces = Array.from({ length: 110 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * canvas.height * 0.4,
    vy: 2 + Math.random() * 5,
    vx: -2 + Math.random() * 4,
    color: ['#c7ff3d', '#ff5a78', '#7189ff', '#111827'][Math.floor(Math.random() * 4)],
  }));
  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((piece) => {
      piece.x += piece.vx;
      piece.y += piece.vy;
      ctx.fillStyle = piece.color;
      ctx.fillRect(piece.x, piece.y, 8, 12);
    });
    if (++frame < 180) requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  draw();
}
