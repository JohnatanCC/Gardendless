import { Vector3 } from 'three';
import type { PlantSpecies } from '@/engine/actors/species';
import type { PokeScene } from '@/engine/behaviours/poke/PokeScene';
import type { Uniform } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { PeaActor, type PeaAssets } from '../PeaActor';
import { createPeaMaterial } from './materials';
import { FIRE_AT, MOUTH } from './measurements';

export class ErvilhaActor extends PeaActor {
  private readonly side: Uniform<number>;
  private readonly view = new Vector3();

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: PeaAssets,
  ) {
    const side = { value: -1 };
    super(world, species, id, {
      model,
      createMaterial: (eyes) => createPeaMaterial(painting, { ...eyes, uSide: side }),
      mouth: MOUTH,
      shots: [FIRE_AT],
      aiming: 0.75,
      yaw: 50,
      aimYaw: 66,
      attackFace: (time) => ({
        angry: time > 0.06 && time < FIRE_AT ? 0.7 : 0,
        surprised: time >= FIRE_AT && time < 0.7 ? 0.8 : 0,
      }),
    });
    this.side = side;
  }

  /** Troca o olho de lado quando ela se vira, com folga para não ficar piscando de frente. */
  protected override updateEyes(dt: number, scene: PokeScene | null) {
    const { x, z } = this.toMouth(this.view.copy(this.world.camera.position));
    if (Math.abs(x) > Math.abs(z) * 0.15) this.side.value = Math.sign(x);
    super.updateEyes(dt, scene);
  }
}
