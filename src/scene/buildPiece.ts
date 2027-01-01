import type { ScenarioDefinition } from '@/content/scenarios/types';
import { createRandom, seedFrom } from '@/core/random';
import type { SceneryBuilder } from '@/engine/scenery/types';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { isSmallScreen } from './device';

export const seedOf = ({ id, seed = id }: ScenarioDefinition, i: number) =>
  seedFrom(`${seed}-${i}`);

/** Monta uma peça do cenário para um mundo. */
export const buildPiece = (build: SceneryBuilder, seed: number, world: GardenWorld) =>
  build({
    time: world.time,
    clearing: world.clearing,
    random: createRandom(seed),
    grid: world.map.grid,
    pool: world.pool,
    planted: world.planted,
    lowDetail: isSmallScreen(),
  });
