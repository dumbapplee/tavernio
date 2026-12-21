// Folds an answer so accents, punctuation and spacing do not fail a correct guess.
export function fold(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd')
    .replace(/ð/g, 'd')
    .replace(/þ/g, 'th')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

function damerau(a, b) {
  if (a === b) return 0;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(0));
  for (let i = 0; i < rows; i += 1) dist[i][0] = i;
  for (let j = 0; j < cols; j += 1) dist[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(
        dist[i - 1][j] + 1,
        dist[i][j - 1] + 1,
        dist[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dist[i][j] = Math.min(dist[i][j], dist[i - 2][j - 2] + 1);
      }
    }
  }
  return dist[a.length][b.length];
}

function mostlyLetters(value) {
  return /[^\u0000-\u024f]/.test(value);
}

function closeEnough(guess, target) {
  if (!guess || !target || guess === target) return guess === target;
  const script = mostlyLetters(guess) || mostlyLetters(target);
  if (script) {
    if (target.length <= 3 || guess.length <= 3) {
      return guess.includes(target) && guess.length <= target.length + 1;
    }
    return damerau(guess, target) <= 1;
  }
  const dist = damerau(guess, target);
  if (dist === 0) return true;
  const shorter = Math.min(guess.length, target.length);
  if (shorter <= 3) return dist === 1 && guess.length !== target.length;
  if (shorter <= 7) return dist <= 1;
  if (shorter <= 12) return dist <= 2;
  return dist <= 3;
}

export function answerHit(text, answersByLocale, locale) {
  const guess = fold(text);
  if (!guess || guess.length > 40) return false;
  const packs = answersByLocale || {};
  const exact = Object.values(packs).flat().map(fold).filter(Boolean);
  if (exact.includes(guess)) return true;
  const fuzzy = [...(packs[locale] || []), ...(packs.en || [])].map(fold).filter(Boolean);
  return fuzzy.some((target) => closeEnough(guess, target));
}
