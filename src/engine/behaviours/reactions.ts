import type { PokeScene } from './poke/PokeScene';

/**
 * Papel que uma planta está vivendo por causa da vizinha. Cada interação nova acrescenta
 * aqui os papéis dela, e o TypeScript mostra quem precisa aprender a reagir.
 */
export type PlantReaction =
  { role: 'curious'; scene: PokeScene } | { role: 'startled'; scene: PokeScene };
