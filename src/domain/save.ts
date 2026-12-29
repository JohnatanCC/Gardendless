import { terrainAt } from './grid';
import { checkPlacement } from './placement';
import type { Cell, GardenMap, PlacedPlant, PlantRules } from './types';

const isCell = (value: unknown): value is Cell => {
  const cell = value as Cell | null;
  return !!cell && Number.isInteger(cell.col) && Number.isInteger(cell.row);
};

/**
 * Confere um jardim salvo antes de usar. Um save pode ser antigo (espécie que saiu do jogo,
 * cenário que mudou de tamanho) ou estar estragado; o que não servir é descartado, sem travar.
 */
export function restorePlants(
  saved: unknown,
  map: GardenMap,
  findRules: (speciesId: string) => PlantRules | undefined,
): PlacedPlant[] {
  if (!Array.isArray(saved)) return [];
  const plants: PlacedPlant[] = [];
  for (const item of saved as Partial<PlacedPlant>[]) {
    const rules = typeof item?.speciesId === 'string' ? findRules(item.speciesId) : undefined;
    if (!rules || typeof item.id !== 'string' || !isCell(item.cell)) continue;
    if (plants.some((plant) => plant.id === item.id)) continue;
    if (checkPlacement(map, plants, rules, item.cell) !== 'ok') continue;
    const landCell =
      isCell(item.landCell) && terrainAt(map, item.landCell) === 'land' ? item.landCell : item.cell;
    plants.push({ id: item.id, speciesId: item.speciesId!, cell: item.cell, landCell });
  }
  return plants;
}
