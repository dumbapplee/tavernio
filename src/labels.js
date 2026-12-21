import { t } from '../public/copy.js';
import { emojiById, spectrumById, textOf, wordById } from './content.js';

export function formatFact(fact, locale) {
  if (!fact) return '';
  const n = fact.n;
  switch (fact.code) {
    case 'text': return String(fact.text ?? '');
    case 'miss': return t(locale, 'miss');
    case 'wrong': return t(locale, 'wrong');
    case 'early': return t(locale, 'early');
    case 'invalid': return t(locale, 'invalid');
    case 'notFound': return t(locale, 'notFound');
    case 'shown': return t(locale, 'shownColor');
    case 'mark': return t(locale, 'markLabel', { n });
    case 'value': return t(locale, 'valueLabel', { n });
    case 'seconds': return `${(Number(n) / 1000).toFixed(3)}s`;
    case 'ms': return `${Math.round(n)} ms`;
    case 'number': return String(Math.round(n));
    case 'error': return t(locale, 'errorLabel', { n });
    case 'fraction': return `${n}/${fact.total}`;
    case 'pairs': return t(locale, 'pairsLabel', { n });
    case 'guesses': return t(locale, 'triesLabel', { n });
    case 'steps': return t(locale, 'stepsLabel', { n });
    case 'bid': return t(locale, 'bidLabel', { bid: fact.bid, profit: fact.profit });
    case 'offer': return t(locale, 'offerLabel', { n: fact.bid });
    case 'dots': return t(locale, 'dotsLabel', { n });
    case 'rps': return t(locale, fact.choice);
    case 'dice': return `${fact.a}+${fact.b} = ${fact.a + fact.b}`;
    case 'card': return String(fact.n);
    case 'word': return textOf(wordById(fact.id)?.answers, locale);
    case 'emoji': return textOf(emojiById(fact.id)?.answers, locale);
    case 'spectrum': {
      const item = spectrumById(fact.id);
      return `${fact.at} · ${t(locale, `pole.${item.left}`)} / ${t(locale, `pole.${item.right}`)}`;
    }
    default: return '';
  }
}
