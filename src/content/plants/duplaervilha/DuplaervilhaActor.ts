import type { PlantSpecies } from '@/engine/actors/species';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { PeaActor, type PeaAssets } from '../PeaActor';
import { createDoublePeaMaterial } from './materials';
import { FIRE_AT, GAP, MOUTH } from './measurements';

/** A ervilha brava: cada ataque solta duas ervilhas, uma logo atrás da outra. */
export class DuplaervilhaActor extends PeaActor {
  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: PeaAssets,
  ) {
    super(world, species, id, {
      model,
      createMaterial: (eyes) => createDoublePeaMaterial(painting, eyes),
      mouth: MOUTH,
      shots: [FIRE_AT, FIRE_AT + GAP],
      aiming: 0.98,
      yaw: 45,
      aimYaw: 62,
      attackFace: (time) => ({ angry: time > 0.06 && time < 0.95 ? 0.45 : 0 }),
    });
  }
}
