import type { Vector3 } from 'three';
import { smoothstep } from '@/core/math';
import type { PlantCue } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import type { Frame, Uniform } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { PeaActor, type PeaAssets } from '../PeaActor';
import { FROST_COLORS, FrostShot } from './FrostShot';
import { createFrostPeaMaterial } from './materials';
import { FIRE_AT, MOUTH } from './measurements';

/** Cospe bolas de gelo. A cada tantas, junta frio na boca e solta uma que congela. */
export class GelevilhaActor extends PeaActor {
  override readonly crumbs = ['#63c3ee', '#bdf3ff', '#2b8f3a'];
  private readonly charge: Uniform<number>;
  private isCharged = false;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: PeaAssets,
  ) {
    const charge = { value: 0 };
    super(world, species, id, {
      model,
      createMaterial: (eyes) => createFrostPeaMaterial(painting, { ...eyes, uCharge: charge }),
      mouth: MOUTH,
      shots: [FIRE_AT],
      aiming: 0.75,
      yaw: 42,
      aimYaw: 62,
      attackFace: (time) => ({
        angry: time > 0.06 && time < FIRE_AT ? 0.75 : 0,
        surprised: time >= FIRE_AT && time < 0.7 ? 0.7 : 0,
      }),
    });
    this.charge = charge;
  }

  override cue(cue: PlantCue) {
    if (cue !== 'charged') return;
    this.isCharged = true;
    this.say('charge');
  }

  protected override onActionStart() {
    super.onActionStart();
    this.isCharged = false;
  }

  protected override animate(frame: Frame) {
    super.animate(frame);
    const { actionTime, isCharged } = this;
    const isFilling = isCharged && this.action === 'attack';
    const faded = 1 - smoothstep(actionTime, FIRE_AT, FIRE_AT + 0.25);
    this.charge.value = isFilling ? smoothstep(actionTime, 0, FIRE_AT * 0.8) * faded : 0;
  }

  protected override shotFrom(from: Vector3) {
    return { shot: new FrostShot(this, from, this.isCharged), colors: FROST_COLORS };
  }
}
