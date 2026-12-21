// Game screens. Each renderer draws into `area` and reports through `ctx`:
// { tr, locale, alive, after(ms, fn), later(fn), bindKey(fn), submit(value), blip(freq) }.
export function el(tag, attrs = {}, ...children) {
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

const ICONS = {
  'color-ghost': '🎨',
  'stop-on-target': '🎯',
  'red-light': '🚦',
  'color-sequence': '🌈',
  'memory-pairs': '🃏',
  'quick-quiz': '⚡',
  spectrum: '📡',
  'complete-word': '🔤',
  'emoji-puzzle': '🧩',
  'rock-paper-scissors': '✊',
  'shortest-path': '🗺️',
};

export function gameIcon(id) {
  return ICONS[id] || '🍺';
}

function shake(node) {
  node.classList.remove('shake');
  void node.offsetWidth;
  node.classList.add('shake');
}

function mixSlider(label, min, max, value, track) {
  const input = el('input', { type: 'range', min: String(min), max: String(max), value: String(value), class: `mix ${track}` });
  return { input, row: el('label', { class: 'mix-row' }, el('span', {}, label), input) };
}

function colorGhost(area, round, ctx) {
  const swatch = el('div', { class: 'flash-swatch' });
  swatch.style.setProperty('--c', `hsl(${round.flash.h} ${round.flash.s}% ${round.flash.l}%)`);
  const caption = el('p', { class: 'caption' }, ctx.tr('remember'));
  area.append(swatch, caption);
  ctx.after(2000, () => {
    swatch.remove();
    caption.textContent = ctx.tr('gone');
    const preview = el('div', { class: 'mixer-preview' });
    const hue = mixSlider(ctx.tr('hue'), 0, 360, 0, 'hue');
    const sat = mixSlider(ctx.tr('sat'), 0, 100, 40, 'sat');
    const light = mixSlider(ctx.tr('light'), 0, 100, 50, 'light');
    const paint = () => {
      preview.style.setProperty('--c', `hsl(${hue.input.value} ${sat.input.value}% ${light.input.value}%)`);
    };
    [hue, sat, light].forEach(({ input }) => input.addEventListener('input', paint));
    paint();
    const button = el('button', { class: 'cta', type: 'button' }, ctx.tr('thisOne'));
    button.addEventListener('click', () => ctx.submit({
      h: Number(hue.input.value),
      s: Number(sat.input.value),
      l: Number(light.input.value),
    }));
    area.append(preview, el('div', { class: 'mixer' }, hue.row, sat.row, light.row), button);
  });
}

function stopTarget(area, round, ctx) {
  const rail = el('div', { class: 'rail' });
  const zone = el('div', { class: 'rail-zone' });
  zone.style.left = `${round.target - 3}%`;
  const puck = el('div', { class: 'rail-puck' }, '🍺');
  rail.append(zone, puck);
  const button = el('button', { class: 'cta big-stop', type: 'button' }, ctx.tr('stop'));
  area.append(el('p', { class: 'caption' }, ctx.tr('visibleMark')), rail, button);

  let pos = 0;
  let dir = 1;
  let last = performance.now();
  let frame = 0;
  let stopped = false;
  const loop = (now) => {
    if (!ctx.alive() || stopped) return;
    const dt = Math.min(40, now - last);
    last = now;
    pos += dir * (dt / 1100) * 100;
    if (pos >= 100) { pos = 100; dir = -1; }
    if (pos <= 0) { pos = 0; dir = 1; }
    puck.style.left = `${pos}%`;
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  ctx.later(() => cancelAnimationFrame(frame));
  const stop = () => {
    if (stopped) return;
    stopped = true;
    rail.classList.add('stopped');
    ctx.submit({ position: pos });
  };
  button.addEventListener('click', stop);
  ctx.bindKey(stop);
}

function redLight(area, round, ctx) {
  const pad = el('button', { class: 'signal wait', type: 'button' }, ctx.tr('wait'));
  area.append(pad);
  const goAt = performance.now() + round.delayMs;
  let goneAt = 0;
  const timer = setInterval(() => {
    if (!ctx.alive()) {
      clearInterval(timer);
      return;
    }
    if (performance.now() >= goAt && !goneAt) {
      goneAt = performance.now();
      clearInterval(timer);
      pad.classList.replace('wait', 'go');
      pad.textContent = ctx.tr('go');
      ctx.blip(880);
    }
  }, 8);
  ctx.later(() => clearInterval(timer));
  const tap = () => {
    if (!ctx.alive()) return;
    clearInterval(timer);
    if (!goneAt) {
      shake(pad);
      pad.textContent = ctx.tr('tooSoon');
      ctx.submit({ early: true, elapsedMs: 0 });
      return;
    }
    ctx.submit({ early: false, elapsedMs: performance.now() - goneAt });
  };
  pad.addEventListener('click', tap);
  ctx.bindKey(tap);
}

function colorSequence(area, round, ctx) {
  const note = el('p', { class: 'caption' }, ctx.tr('look'));
  const keys = round.colors.map((color) => {
    const button = el('button', { class: 'color-key', type: 'button' }, color.name);
    button.style.setProperty('--c', color.hex);
    button.disabled = true;
    return button;
  });
  area.append(note, el('div', { class: 'color-grid' }, keys));
  let step = 0;
  let ready = false;
  const flash = (key, ms) => {
    key.classList.add('lit');
    ctx.after(ms, () => key.classList.remove('lit'));
  };
  const play = (index) => {
    if (index >= round.sequence.length) {
      note.textContent = ctx.tr('repeat');
      ready = true;
      keys.forEach((key) => { key.disabled = false; });
      return;
    }
    const key = keys[round.sequence[index]];
    flash(key, 520);
    ctx.after(640, () => play(index + 1));
  };
  ctx.after(400, () => play(0));
  const started = performance.now();
  keys.forEach((key, index) => key.addEventListener('click', () => {
    if (!ready) return;
    flash(key, 160);
    if (index !== round.sequence[step]) {
      shake(key);
      ctx.submit({ correct: step, elapsed: performance.now() - started });
      return;
    }
    step += 1;
    if (step === round.sequence.length) ctx.submit({ correct: step, elapsed: performance.now() - started });
  }));
}

function memoryPairs(area, round, ctx) {
  const note = el('p', { class: 'caption' }, ctx.tr('pairs', { n: 0 }));
  let open = [];
  let pairs = 0;
  let locked = false;
  const started = performance.now();
  const clock = el('span', { class: 'clock' }, '0.0s');
  const tick = setInterval(() => {
    clock.textContent = `${((performance.now() - started) / 1000).toFixed(1)}s`;
  }, 100);
  ctx.later(() => clearInterval(tick));
  const cards = round.cards.map((card, index) => {
    const label = card.label || card;
    const pair = card.pair || label;
    const button = el('button', { class: 'flip', type: 'button', 'data-index': String(index), 'data-pair': pair },
      el('span', { class: 'face back' }, '✦'),
      el('span', { class: 'face front' }, label));
    button.addEventListener('click', () => {
      if (locked || button.classList.contains('open') || button.classList.contains('gone')) return;
      button.classList.add('open');
      open.push(button);
      if (open.length < 2) return;
      const [first, second] = open;
      open = [];
      if (first.dataset.pair === second.dataset.pair) {
        pairs += 1;
        note.textContent = ctx.tr('pairs', { n: pairs });
        first.classList.add('gone');
        second.classList.add('gone');
        if (pairs === 8) ctx.submit({ pairs, elapsed: performance.now() - started });
        return;
      }
      locked = true;
      ctx.after(700, () => {
        first.classList.remove('open');
        second.classList.remove('open');
        locked = false;
      });
    });
    return button;
  });
  const done = el('button', { class: 'cta', type: 'button' }, ctx.tr('closeRound'));
  done.addEventListener('click', () => ctx.submit({ pairs, elapsed: performance.now() - started }));
  area.append(el('div', { class: 'pair-meta' }, note, clock), el('div', { class: 'cards' }, cards), done);
}

function choiceQuestion(area, round, ctx) {
  const started = performance.now();
  const letters = ['A', 'B', 'C', 'D'];
  const buttons = round.choices.map((choice, index) => {
    const button = el('button', { class: `answer a${index % 4}`, type: 'button' },
      el('b', {}, letters[index] || String(index + 1)),
      el('span', {}, String(choice)));
    button.addEventListener('click', () => {
      if (!ctx.alive()) return;
      buttons.forEach((other) => { other.disabled = true; });
      button.classList.add('picked');
      ctx.submit({ choice: index, elapsed: performance.now() - started });
    });
    return button;
  });
  area.append(el('div', { class: 'question' }, round.prompt), el('div', { class: 'answers' }, buttons));
}

function spectrum(area, round, ctx) {
  const input = el('input', { class: 'spectrum', type: 'range', min: '0', max: '100', value: '50' });
  const bubble = el('output', { class: 'bubble' }, '50');
  const place = () => {
    bubble.textContent = input.value;
    bubble.style.left = `${input.value}%`;
  };
  input.addEventListener('input', place);
  place();
  const button = el('button', { class: 'cta', type: 'button' }, ctx.tr('mark'));
  button.addEventListener('click', () => ctx.submit({ position: Number(input.value) }));
  area.append(
    el('div', { class: 'spectrum-card' },
      el('div', { class: 'ends' }, el('span', {}, round.left), el('span', {}, round.right)),
      el('div', { class: 'dial' }, bubble, input),
      el('p', { class: 'word-chip' }, round.word)),
    button,
  );
}

function wordEntry(area, round, ctx) {
  const started = performance.now();
  const clue = round.pattern
    ? el('div', { class: 'tiles' }, [...round.pattern].map((letter) => (
      el('span', { class: letter === '_' ? 'tile blank' : 'tile' }, letter === '_' ? '' : letter)
    )))
    : el('div', { class: 'emoji-clue' }, round.clue);
  const input = el('input', { class: 'word-input', type: 'text', autocomplete: 'off', placeholder: ctx.tr('theWord'), lang: ctx.locale });
  const button = el('button', { class: 'cta', type: 'button' }, ctx.tr('send'));
  const hint = el('p', { class: 'caption' }, ctx.tr('closeHint'));
  const send = () => {
    if (!input.value.trim()) {
      shake(input);
      return;
    }
    ctx.submit({ text: input.value, elapsed: performance.now() - started });
  };
  button.addEventListener('click', send);
  input.addEventListener('keydown', (event) => { if (event.key === 'Enter') send(); });
  area.append(clue, hint, input, button);
  input.focus();
}

function rockPaperScissors(area, round, ctx) {
  const throws = [
    ['rock', '✊', ctx.tr('rock')],
    ['paper', '✋', ctx.tr('paper')],
    ['scissors', '✌️', ctx.tr('scissors')],
  ];
  const buttons = throws.map(([choice, icon, label]) => {
    const button = el('button', { class: 'throw', type: 'button' }, el('span', { class: 'throw-icon' }, icon), el('span', {}, label));
    button.addEventListener('click', () => {
      if (!ctx.alive()) return;
      buttons.forEach((other) => { other.disabled = true; });
      button.classList.add('picked');
      area.querySelector('.throws').after(el('p', { class: 'caption' }, `${ctx.tr('youThrew')} ${icon} ${label}`));
      ctx.submit({ choice });
    });
    return button;
  });
  area.append(el('div', { class: 'throws' }, buttons));
}

function shortestPath(area, round, ctx) {
  const note = el('p', { class: 'caption' }, ctx.tr('steps', { n: 0 }));
  const path = [round.start];
  const cells = Array.from({ length: round.size * round.size }, () => el('button', { class: 'cell', type: 'button' }));
  const paint = () => {
    cells.forEach((cell, index) => {
      cell.className = 'cell';
      cell.textContent = '';
      if (round.blocks.includes(index)) cell.classList.add('block');
      if (index === round.start) {
        cell.classList.add('start');
        cell.textContent = 'S';
      }
      if (index === round.end) {
        cell.classList.add('end');
        cell.textContent = 'E';
      }
      const step = path.indexOf(index);
      if (step > 0) {
        cell.classList.add('step');
        cell.textContent = String(step);
      }
    });
    note.textContent = ctx.tr('steps', { n: Math.max(0, path.length - 1) });
  };
  cells.forEach((cell, index) => cell.addEventListener('click', () => {
    if (!ctx.alive() || round.blocks.includes(index)) return;
    if (path.at(-1) === index && path.length > 1) {
      path.pop();
      paint();
      return;
    }
    const last = path.at(-1);
    const sameRow = Math.floor(index / round.size) === Math.floor(last / round.size);
    const sameCol = index % round.size === last % round.size;
    const adjacent = (Math.abs(index - last) === 1 && sameRow) || (Math.abs(index - last) === round.size && sameCol);
    if (!adjacent || path.includes(index)) {
      shake(cell);
      return;
    }
    path.push(index);
    paint();
    if (index === round.end) ctx.submit({ path: [...path] });
  }));
  paint();
  area.append(note, el('div', { class: 'path' }, cells));
}

export const renderers = {
  'color-ghost': colorGhost,
  'stop-on-target': stopTarget,
  'red-light': redLight,
  'color-sequence': colorSequence,
  'memory-pairs': memoryPairs,
  'quick-quiz': choiceQuestion,
  spectrum,
  'complete-word': wordEntry,
  'emoji-puzzle': wordEntry,
  'rock-paper-scissors': rockPaperScissors,
  'shortest-path': shortestPath,
};
