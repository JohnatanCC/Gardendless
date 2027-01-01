import { MathUtils, Vector3, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TAU } from '@/core/math';
import { dice } from '@/core/random';
import type { PlantAction } from '@/domain/types';
import { createEyeUniforms, EyeController, type Expression } from '@/engine/actors/EyeController';
import { PlantActor, type PlantCue } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import { FROST, ICE_SHARDS } from '@/engine/battle/IceBlock';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { createLettuceMaterial } from './materials';
import { BURST_AT } from './measurements';

export interface AlfacebergAssets {
  model: GLTF;
  painting: Texture;
}

const YAW = MathUtils.degToRad(20);
const LEAVES = ['#8ff0ea', '#3cc4c8', '#1f9aa6', '#f4ffff'];
const BRACED: Expression = { shut: 1 };

/** No jardim ela brota de novo depois de estourar. Na batalha, some e deixa todos congelados. */
export class AlfacebergActor extends PlantActor {
  override readonly crumbs = LEAVES;
  private readonly eyes: EyeController;
  private readonly eyeCenter = new Vector3();
  private hasBurst = false;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: AlfacebergAssets,
  ) {
    super(world, species, id, {
      model,
      clips: { idle: 'Parada', attack: 'Congelar', happy: 'Feliz', hurt: 'Dano', plant: 'Plantar' },
      handledBones: [],
      yaw: YAW,
      faceYaw: 0,
    });
    const uniforms = createEyeUniforms();
    this.eyes = new EyeController(uniforms, world.pointer, world.calm);
    const material = createLettuceMaterial(painting, uniforms);
    for (const mesh of this.meshes) {
      mesh.material = material;
      this.outline(mesh);
    }
  }

  override cue(cue: PlantCue) {
    if (cue === 'exploded') this.burst();
  }

  protected override onActionStart(action: PlantAction) {
    this.hasBurst = false;
    this.root.visible = true;
    if (action === 'attack') this.sayTied('shiver');
  }

  protected override nextAction(): PlantAction {
    return this.action === 'attack' ? 'plant' : 'idle';
  }

  protected animate({ dt }: Frame) {
    // na batalha quem decide a hora são as regras
    if (!this.world.battle && this.action === 'attack' && this.actionTime >= BURST_AT) this.burst();
    const { x, z } = this.position;
    this.world.lean.apply(this.eyeCenter.set(x + 0.08, 0.38, z + 0.3));
    this.eyes.update(dt, {
      action: this.action,
      actionTime: this.actionTime,
      attackFace: BRACED,
      comfort: this.comfort,
      camera: this.world.camera,
      center: this.eyeCenter,
    });
  }

  /** Lascas de gelo, flocos e uma nuvem fria rente ao chão. */
  private burst() {
    if (this.hasBurst) return;
    this.hasBurst = true;
    this.releaseSound();
    this.root.visible = false;
    this.say('freeze');
    const { calm, particles, blasts, quake } = this.world;
    blasts.at(this.above(0.45), 0.95, 'ice');
    quake.kick(0.03);
    const shards = { colors: ICE_SHARDS, speed: 2.7, lift: 4.6 };
    particles.burst(this.above(0.25), { ...shards, count: calm ? 3 : 24, size: 0.09 });
    for (let i = 0; i < (calm ? 4 : 22); i++) {
      const angle = dice.range(0, TAU);
      const speed = dice.range(1.2, 4);
      particles.spark({
        position: this.above(0.4),
        velocity: new Vector3(Math.cos(angle) * speed, dice.range(-0.4, 2.4), Math.sin(angle)),
        life: dice.range(0.4, 0.8),
        size: dice.range(0.05, 0.13),
        material: FROST,
      });
    }
    for (let i = 0; i < (calm ? 3 : 12); i++) {
      const angle = (i / 12) * TAU;
      const velocity = new Vector3(Math.cos(angle) * 2.1, 0.25, Math.sin(angle) * 1.2);
      particles.puff(this.above(0.12), velocity, dice.range(0.5, 0.9), dice.range(0.14, 0.26));
    }
  }

  private above(height: number) {
    const { x, z } = this.position;
    return this.world.lean.apply(new Vector3(x, height, z));
  }
}
