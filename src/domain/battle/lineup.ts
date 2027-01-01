import type { Wave } from './types';

/** A cada tantos zumbis de um tipo na fase, ele se repete mais uma vez. */
const PER_COPY = 5;
const MOST_COPIES = 5;

/**
 * Os zumbis que ficam à mostra antes da fase: todo tipo aparece, e quem vem mais se repete mais. Os tipos
 * saem misturados, na ordem em que surgem na fase.
 */
export function lineup(waves: readonly Pick<Wave, 'zombies'>[]): string[] {
  const counts = new Map<string, number>();
  for (const id of waves.flatMap(({ zombies }) => zombies)) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const copies = [...counts].map(
    ([id, count]) => [id, Math.min(MOST_COPIES, 1 + Math.floor(count / PER_COPY))] as const,
  );
  return Array.from({ length: MOST_COPIES }, (_, turn) =>
    copies.filter(([, total]) => total > turn).map(([id]) => id),
  ).flat();
}

/** Onde cada um fica no espaço reservado: 0 a 1 para o lado e do fundo para a frente, em fileiras alternadas. */
export function lineupSpots(count: number): { across: number; down: number }[] {
  const cols = count <= 4 ? 2 : count <= 12 ? 3 : 4;
  const rows = Math.ceil(count / cols);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    return {
      across: ((i % cols) + (row % 2 ? 0.75 : 0.25)) / cols,
      down: rows === 1 ? 0.5 : row / (rows - 1),
    };
  });
}
