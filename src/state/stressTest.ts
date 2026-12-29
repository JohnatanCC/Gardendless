import { PLANTS } from '@/content/plants';
import type { ScenarioDefinition } from '@/content/scenarios/types';
import { findFreeCell } from '@/domain/placement';
import type { PlacedPlant } from '@/domain/types';

/**
 * Teste de carga, só no `npm run dev`: abra `http://localhost:5173/?plantas=20` para encher o
 * jardim. O jardim salvo não é lido nem alterado, e o fps aparece no título da aba.
 */
export const STRESS_PLANTS =
  import.meta.env.DEV && typeof location !== 'undefined'
    ? Number(new URLSearchParams(location.search).get('plantas')) || 0
    : 0;

/** Espécies alternadas, cada uma no terreno que aceita, até encher ou acabar o espaço. */
export function crowdedGarden(scenario: ScenarioDefinition, count: number): PlacedPlant[] {
  const plants: PlacedPlant[] = [];
  for (let i = 0; i < count; i++) {
    const species = PLANTS[i % PLANTS.length];
    const cell = findFreeCell(scenario, plants, 'land', { col: 0, row: 0 });
    if (!cell || !species.habitat.lives.includes('land')) continue;
    plants.push({ id: `carga-${i + 1}`, speciesId: species.id, cell, landCell: cell });
  }
  return plants;
}
