import type { PlantRules, Terrain } from './types';

export interface Surroundings {
  terrain: Terrain;
}

/**
 * O quanto a planta gosta de onde está: 0 é murcha e desbotada, 1 é viva e feliz.
 *
 * Hoje só o terreno conta. É aqui, e só aqui, que entram as próximas regras de humor
 * (clima do cenário, vizinhas de fogo e de gelo, estar regada). A cor, a postura e os
 * olhos já obedecem a este número, então a planta reage sem mexer em mais nada.
 */
export const comfort = (rules: PlantRules, { terrain }: Surroundings): number =>
  terrain === rules.habitat.favorite ? 1 : 0;
