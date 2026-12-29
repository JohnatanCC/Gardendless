import { isInside, nearestCell, sameCell, terrainAt } from './grid';
import type { Cell, GardenMap, PlacedPlant, PlantRules, Terrain } from './types';

export type PlacementResult = 'ok' | 'outside' | 'occupied' | 'wrong-terrain';

export const plantAt = (plants: readonly PlacedPlant[], cell: Cell) =>
  plants.find((plant) => sameCell(plant.cell, cell));

/** Regra única de "pode plantar aqui?". O mouse, os botões e o save passam todos por ela. */
export function checkPlacement(
  map: GardenMap,
  plants: readonly PlacedPlant[],
  rules: PlantRules,
  cell: Cell,
  /** Planta que está sendo movida: ela não bloqueia a si mesma. */
  movingId?: string,
): PlacementResult {
  if (!isInside(map.grid, cell)) return 'outside';
  const occupant = plantAt(plants, cell);
  if (occupant && occupant.id !== movingId) return 'occupied';
  if (!rules.habitat.lives.includes(terrainAt(map, cell))) return 'wrong-terrain';
  return 'ok';
}

/** Quadrado livre mais próximo com o terreno pedido. */
export const findFreeCell = (
  map: GardenMap,
  plants: readonly PlacedPlant[],
  terrain: Terrain,
  near: Cell,
) =>
  nearestCell(map.grid, near, (cell) => terrainAt(map, cell) === terrain && !plantAt(plants, cell));
