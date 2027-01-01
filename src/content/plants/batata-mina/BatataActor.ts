import { MathUtils, Vector3, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { keyframes, lerp, TAU } from '@/core/math';
import { dice } from '@/core/random';
import type { PlantAction } from '@/domain/types';
import {
  createEyeUniforms,
  EyeController,
  type EyeUniforms,
  type Expression,
} from '@/engine/actors/EyeController';
import { PlantActor, type PlantCue } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { SPARKS } from '@/engine/effects/sunBall';
import { createPotatoMaterial } from './materials';
import { BOOM_AT, BURIED } from './measurements';

export interface BatataAssets {
  model: GLTF;
  painting: Texture;
}

const YAW = MathUtils.degToRad(20);
const FLESH = ['#ffe48a', '#e0b070', '#9c6a3c'];
const DEBRIS = ['#6b3020', '#4d2116', '#a5684a', '#ffe48a', '#ff2418'];
const DUST = ['#a5684a', '#8c5239', '#c08058'];
/** Ela salta da terra, passa um pouco do lugar e assenta. */
const POP = { times: [0, 0.14, 0.26, 0.4], buried: [1, -0.16, 0.05, 0] };

/** No jardim ela já está pronta e brota de novo depois de explodir. Na batalha, primeiro precisa armar. */
export class BatataActor extends PlantActor {
  override readonly crumbs = FLESH;
  private readonly eyes: EyeController;
  private readonly eyeCenter = new Vector3();
  /** Segundos desde que saiu da terra, ou `null` enquanto está enterrada. */
  private armedFor: number | null;
  private depth: number;
  private hasExploded = false;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: BatataAssets,
  ) {
    super(world, species, id, {
      model,
      clips: { idle: 'Parada', attack: 'Explodir', happy: 'Feliz', hurt: 'Dano', plant: 'Plantar' },
      handledBones: ['corpo', 'botao'],
      yaw: YAW,
      faceYaw: 0,
    });
    this.armedFor = world.battle ? null : Infinity;
    this.depth = world.battle ? 1 : 0;
    const uniforms: EyeUniforms = createEyeUniforms();
    this.eyes = new EyeController(uniforms, world.pointer, world.calm);
    const material = createPotatoMaterial(painting, uniforms);
    for (const mesh of this.meshes) {
      mesh.material = material;
      this.outline(mesh);
    }
  }

  override cue(cue: PlantCue) {
    if (cue === 'armed') this.popUp();
    else if (cue === 'exploded') this.explode();
  }

  protected override onActionStart(action: PlantAction) {
    this.hasExploded = false;
    this.root.visible = true;
    if (action === 'attack') this.sayTied('press');
  }

  /** Depois da explosão sobra só a terra, e ela brota de novo. */
  protected override nextAction(): PlantAction {
    return this.action === 'attack' ? 'plant' : 'idle';
  }

  protected animate({ dt }: Frame) {
    if (this.armedFor !== null) {
      this.armedFor += dt;
      this.depth = keyframes(this.armedFor, POP.times, POP.buried);
    }
    this.sink();
    // na batalha quem decide a hora são as regras
    if (!this.world.battle && this.action === 'attack' && this.actionTime >= BOOM_AT) {
      this.explode();
    }
    this.updateEyes(dt);
  }

  private sink() {
    if (!this.depth) return;
    const size = lerp(1, BURIED.size, this.depth);
    const body = this.rig.get('corpo');
    body.scale.multiplyScalar(size);
    body.position.y -= BURIED.down * this.depth;
    this.rig.get('botao').scale.divideScalar(size);
  }

  private popUp() {
    this.armedFor = 0;
    this.say('armed');
    this.scatter(DUST, { count: 14, speed: 1.3, lift: 2.6, size: 0.05 });
  }

  private explode() {
    if (this.hasExploded) return;
    this.hasExploded = true;
    this.releaseSound();
    this.root.visible = false;
    this.say('boom');
    this.scatter(DEBRIS, { count: 34, speed: 3.4, lift: 5.8, size: 0.1 });
    const { calm, particles } = this.world;
    const center = this.blastCenter(0.3);
    this.world.blasts.at(this.blastCenter(0.45), 1.05);
    this.world.quake.kick(0.1);
    for (let i = 0; i < (calm ? 6 : 34); i++) {
      particles.spark({
        position: center,
        velocity: direction().multiplyScalar(dice.range(2, 6.8)),
        life: dice.range(0.25, 0.55),
        size: dice.range(0.1, 0.27),
        material: SPARKS[i % SPARKS.length],
      });
    }
    for (let i = 0; i < (calm ? 3 : 14); i++) {
      const velocity = direction().multiplyScalar(dice.range(1.2, 3.2));
      velocity.y = Math.abs(velocity.y) + 0.5;
      particles.puff(center, velocity, dice.range(0.6, 1.2), dice.range(0.2, 0.42));
    }
  }

  private scatter(
    colors: string[],
    options: { count: number; speed: number; lift: number; size: number },
  ) {
    const count = this.world.calm ? 3 : options.count;
    this.world.particles.burst(this.blastCenter(0.08), { ...options, colors, count });
  }

  private blastCenter(height: number) {
    const { x, z } = this.position;
    return this.world.lean.apply(new Vector3(x, height, z));
  }

  private updateEyes(dt: number) {
    const { x, z } = this.position;
    this.world.lean.apply(this.eyeCenter.set(x, 0.22, z + 0.2));
    const justArmed = this.armedFor !== null && this.armedFor < 0.9;
    this.eyes.update(dt, {
      action: this.action,
      actionTime: this.actionTime,
      attackFace: PRESSED,
      reaction: justArmed ? { face: { surprised: 1 } } : null,
      comfort: this.comfort,
      camera: this.world.camera,
      center: this.eyeCenter,
    });
  }
}

const PRESSED: Expression = { surprised: 1 };

/** Uma direção qualquer, igual para todos os lados. */
function direction() {
  const angle = dice.range(0, TAU);
  const up = dice.range(-1, 1);
  const side = Math.sqrt(1 - up * up);
  return new Vector3(Math.cos(angle) * side, up, Math.sin(angle) * side);
}
