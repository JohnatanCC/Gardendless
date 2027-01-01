import { MathUtils, Matrix4, Plane, Quaternion, Vector3, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clamp, damp, keyframes, smoothstep } from '@/core/math';
import { createEyeUniforms, EyeController } from '@/engine/actors/EyeController';
import { PlantActor, type PlantCue } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import type { Frame } from '@/engine/frame';
import { createSkinnedInk } from '@/engine/render/ink';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { GroundSpikes } from './GroundSpikes';
import { createCactusMaterial } from './materials';
import { BURIED, FIRE_AT, MOUTH, STRETCHED, TRUNK } from './measurements';
import { THORN_COLORS, ThornShot } from './thorn';

export interface CactoAssets {
  model: GLTF;
  painting: Texture;
}

const YAW = MathUtils.degToRad(38);
/** Virado para atirar: quase de lado, com os olhos ainda aparecendo. */
const AIM = MathUtils.degToRad(62);
const AIMING = 0.85;
const DUST = ['#a5684a', '#8c5239', '#c08058'];
/** Segundos para entrar e para sair da terra. */
const DIG = { down: 0.28, up: 0.36 };
/** Segundos para esticar, passando um pouco do ponto, e para voltar. */
const RISE = { up: 0.42, down: 0.36 };
/** Quanto da esticada os braços acompanham. */
const ARMS_FOLLOW = 0.72;
/** Altura do espinho mirado em quem voa. */
const HIGH_SHOT = 1.42;
const UP = new Vector3(0, 1, 0);
const FRONT = new Vector3(0, 0, 1);
/** Tão longe que não corta nada. */
const NO_CUT = 1000;
const SIDE = new Vector3(1, 0, 0);

/** Cospe espinhos de longe e estica o tronco para alcançar quem voa. De perto, entra na terra e fere quem pisa em cima. */
export class CactoActor extends PlantActor {
  private readonly eyes: EyeController;
  private readonly eyeCenter = new Vector3();
  private readonly spikes = new GroundSpikes();
  /** Leva do modelo parado para o osso da boca. */
  private readonly mouthInverse: Matrix4;
  /** A linha da terra. O que passa para baixo dela não aparece. */
  private readonly soilLine = new Plane(new Vector3(0, 1, 0), NO_CUT);
  private readonly turnQuaternion = new Quaternion();
  private hasFired = false;
  private isBuried = false;
  /** 0 = de pé, 1 = só o topo da cabeça de fora. */
  private depth = 0;
  private aimsHigh = false;
  /** 0 = do tamanho normal, 1 = esticado. */
  private reach = 0;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: CactoAssets,
  ) {
    super(world, species, id, {
      model,
      clips: { idle: 'Parada', attack: 'Atirar', happy: 'Feliz', hurt: 'Dano', plant: 'Plantar' },
      handledBones: [
        'base',
        'tronco',
        'cabeca',
        'boca',
        'flor',
        'bracoE',
        'bracoD',
        'espinhoA',
        'espinhoB',
      ],
      yaw: YAW,
      faceYaw: 0,
    });
    const uniforms = createEyeUniforms();
    this.eyes = new EyeController(uniforms, world.pointer, world.calm);
    const material = createCactusMaterial(painting, uniforms);
    const ink = createSkinnedInk();
    material.clippingPlanes = ink.clippingPlanes = [this.soilLine];
    for (const mesh of this.meshes) {
      mesh.material = material;
      this.outline(mesh, ink);
    }
    const { bones, boneInverses } = this.meshes[0].skeleton;
    this.mouthInverse = boneInverses[bones.indexOf(this.rig.get('boca'))];
    this.spikes.object.rotation.x = -world.lean.angle;
    this.spikes.object.scale.copy(this.root.scale);
    this.stage.add(this.spikes.object);
  }

  override cue(cue: PlantCue) {
    if (cue === 'burrowed') this.bury(true);
    else if (cue === 'surfaced') this.bury(false);
    else if (cue === 'aimedHigh') this.aimsHigh = true;
    else if (cue === 'aimedLow') this.aimsHigh = false;
    else if (cue === 'stabbed') {
      this.spikes.stab();
      this.say('stab');
    }
  }

  protected override onActionStart() {
    this.hasFired = false;
  }

  protected override onPlaceChange() {
    const { x, z } = this.position;
    this.world.lean.apply(this.spikes.object.position.set(x, 0, z));
  }

  protected animate({ dt, time }: Frame) {
    const step = this.isBuried ? dt / DIG.down : -dt / DIG.up;
    this.depth = clamp(this.depth + step, 0, 1);
    const tall = this.aimsHigh && !this.isBuried;
    this.reach = clamp(this.reach + (tall ? dt / RISE.up : -dt / RISE.down), 0, 1);
    this.updateTurn(dt);
    this.stretch();
    this.spikes.update(dt, this.isBuried);
    this.sink();
    this.bristle(time);
    if (this.action === 'attack' && !this.hasFired && this.actionTime >= FIRE_AT) this.fire();
    this.updateEyes(dt);
  }

  protected override get shadowSize() {
    return 1 - 0.3 * this.depth;
  }

  private bury(isBuried: boolean) {
    this.isBuried = isBuried;
    // o tiro que estava saindo é engolido junto
    if (isBuried && this.action === 'attack') this.perform('idle');
    this.say(isBuried ? 'dig' : 'rise');
    const { x, z } = this.position;
    this.world.particles.burst(new Vector3(x, 0.06, z), {
      colors: DUST,
      count: this.world.calm ? 3 : 18,
      speed: 1.5,
      lift: 2.5,
      size: 0.055,
    });
  }

  private updateTurn(dt: number) {
    const aims = this.action === 'attack' && this.actionTime < AIMING;
    this.turn = damp(this.turn, aims ? AIM - this.restFaceAngle : 0, aims ? 14 : 5, dt);
    this.rig
      .get('base')
      .quaternion.premultiply(this.turnQuaternion.setFromAxisAngle(UP, this.turn));
    // triste, ele deixa a cabeça cair
    this.rig.rotate('cabeca', SIDE, 12 * (1 - this.comfort));
  }

  /** Quanto a cabeça está acima do normal. */
  private get lift() {
    return STRETCHED * keyframes(this.reach, [0, 0.7, 1], [0, 1.1, 1]);
  }

  /** O tronco fica comprido e um pouco mais fino; a cabeça e os braços sobem com ele, sem se deformar. */
  private stretch() {
    if (!this.reach) return;
    const { lift } = this;
    const thin = 1 - 0.12 * this.reach;
    this.rig.get('tronco').scale.multiply(new Vector3(thin, 1 + lift / TRUNK, thin));
    this.rig.get('cabeca').position.y += lift;
    for (const arm of ['bracoE', 'bracoD']) this.rig.get(arm).position.y += ARMS_FOLLOW * lift;
  }

  /**
   * O corpo desce inteiro, com os braços e a boca recolhidos. Na batalha as plantas flutuam inclinadas e
   * o gramado não esconde nada, então o corte é feito na linha da terra.
   */
  private sink() {
    if (!this.depth) {
      this.soilLine.constant = NO_CUT;
      return;
    }
    this.soilLine.normal.copy(UP).applyQuaternion(this.root.quaternion);
    this.soilLine.constant = -this.soilLine.normal.dot(this.root.position);
    const depth = smoothstep(this.depth, 0, 1);
    this.rig.get('base').position.y -= BURIED * depth;
    for (const name of ['bracoE', 'bracoD', 'boca']) {
      this.rig.get(name).scale.multiplyScalar(1 - 0.7 * depth);
    }
  }

  /** A cada golpe, os espinhos e a flor que ficaram de fora tremem junto. */
  private bristle(time: number) {
    const { force } = this.spikes;
    if (!force) return;
    const swing = Math.sin(time * 48) * force;
    this.rig.rotate('espinhoA', FRONT, 24 * swing);
    this.rig.rotate('espinhoB', FRONT, -24 * swing);
    this.rig.rotate('flor', FRONT, 5 * swing);
    this.rig.rotate('cabeca', FRONT, 2.5 * swing);
  }

  private fire() {
    this.hasFired = true;
    this.root.updateMatrixWorld(true);
    const from = new Vector3(...MOUTH)
      .applyMatrix4(this.mouthInverse)
      .applyMatrix4(this.rig.get('boca').matrixWorld);
    this.say('shoot', {}, from);
    this.world.projectiles.launch(new ThornShot(this, from, this.aimsHigh ? HIGH_SHOT : undefined));
    this.world.particles.burst(from, {
      colors: THORN_COLORS,
      count: this.world.calm ? 0 : 3,
      speed: 0.8,
      lift: 0.8,
      size: 0.035,
    });
  }

  private updateEyes(dt: number) {
    const { x, z } = this.position;
    this.world.lean.apply(
      this.eyeCenter.set(x + 0.05, 0.87 + this.lift - BURIED * this.depth, z + 0.1),
    );
    const time = this.actionTime;
    this.eyes.update(dt, {
      action: this.action,
      actionTime: time,
      // fecha os olhos com força na hora de cuspir
      attackFace: { shut: time > 0.4 && time < 0.68 ? 1 : 0, angry: time < 0.4 ? 1 : 0 },
      reaction: this.isBuried ? { face: { angry: 1 } } : null,
      comfort: this.comfort,
      camera: this.world.camera,
      center: this.eyeCenter,
    });
  }
}
