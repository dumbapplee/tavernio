// Catalogue of 1v1 rounds. `id` is stable and used in saved matches. Each game has a single clear goal and a fast loop.
export const GAMES = [
  { id: 'color-ghost', name: 'Cor fantasma', category: 'reflexo', seconds: 12, implemented: true },
  { id: 'stop-on-target', name: 'Stop no alvo', category: 'reflexo', seconds: 10, implemented: true },
  { id: 'red-light', name: 'Reação ao vermelho', category: 'reflexo', seconds: 8, implemented: true },
  { id: 'color-sequence', name: 'Sequência de cores', category: 'memoria', seconds: 16, implemented: true },
  { id: 'memory-pairs', name: 'Pares rápidos', category: 'memoria', seconds: 18, implemented: true },
  { id: 'quick-quiz', name: 'Quiz relâmpago', category: 'palavras', seconds: 9, implemented: true },
  { id: 'spectrum', name: 'Espectro', category: 'palavras', seconds: 12, implemented: true },
  { id: 'complete-word', name: 'Completa a palavra', category: 'palavras', seconds: 12, implemented: true },
  { id: 'emoji-puzzle', name: 'Emoji-puzzle', category: 'palavras', seconds: 12, implemented: true },
  { id: 'rock-paper-scissors', name: 'Pedra, papel, tesoura', category: 'sorte', seconds: 8, implemented: true },
  { id: 'shortest-path', name: 'Caminho mais curto', category: 'logica', seconds: 16, implemented: true },
];
