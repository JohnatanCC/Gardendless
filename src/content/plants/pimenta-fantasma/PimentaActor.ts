import { MathUtils, MeshBasicMaterial, Object3D, SkinnedMesh, Vector3, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clamp, damp, lerp, TAU } from '@/core/math';
import { dice } from '@/core/random';
import type { PlantAction } from '@/domain/types';
import { createEyeUniforms, EyeController, type Expression } from '@/engine/actors/EyeController';
import { PlantActor, type PlantCue } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { createGhostInk, createGhostMaterial, HOLLOW, type GhostUniforms } from './materials';
import { BOOM_AT, FUSE } from './measurements';

export interface PimentaAssets {
  model: GLTF;
  painting: Texture;
}

const YAW = MathUtils.degToRad(20);
const SIZE = 1.15;
const SCRAPS = ['#f4fbff', '#c3e6fb', '#8cc4ea', '#2f8a1e'];
/** A vida sugada, da mais clara para a mais escura. */
const WISPS = ['#f2fdff', '#a9ecff', '#5cc8f2'].map((color) => new MeshBasicMaterial({ color }));
const LIGHT = '#8fdcff';
/** Segundos que a vida escorre depois de cada gole, e entre um fiapo e outro. */
const SIP = 0.5;
const WISP_EVERY = 0.045;
/** Segundos com a cara furiosa depois do último gole. */
const FURY = 0.9;
/** Quanto ela cresce ao se enfurecer e quanto ainda incha até encher. */
const GROWTH = { fury: 0.2, full: 0.16 };
/** O corpo no fim da contagem. */
const FAINTEST = 0.2;
const SCREAM: Expression = { surprised: 1 };
const SIDE = new Vector3(0, 0, 1);

/**
 * Flutua quieta até um zumbi chegar perto. Aí vira um fantasma furioso e suga a vida de todos à frente. Cheia, ou no fim
 * da contagem, em que vai sumindo, ela explode. No jardim, brota de novo.
 */
export class PimentaActor extends PlantActor {
  override readonly crumbs = SCRAPS;
  private readonly eyes: EyeController;
  private readonly uniforms: GhostUniforms = { ...createEyeUniforms(), uHaunt: { value: 0 } };
  private readonly eyeCenter = new Vector3();
  /** O peito dela, para onde a vida corre. */
  private readonly heart = new Object3D();
  private readonly veil;
  private readonly ink = createGhostInk();
  private readonly hollows: SkinnedMesh[];
  /** De onde a vida está saindo agora, e por quantos segundos ainda. */
  private chests: readonly Vector3[] = [];
  private sipping = 0;
  private nextWisp = 0;
  private full = 0;
  private fury = 0;
  private gulp = 0;
  /** Segundos desde o começo da contagem. */
  private fadingFor: number | null = null;
  private beats = 0;
  private hasExploded = false;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: PimentaAssets,
  ) {
    super(world, species, id, {
      model,
      clips: { idle: 'Parada', attack: 'Explodir', happy: 'Feliz', hurt: 'Dano', plant: 'Plantar' },
      handledBones: ['corpo', 'cabo', 'cauda'],
      yaw: YAW,
      faceYaw: 0,
      scale: SIZE,
    });
    this.eyes = new EyeController(this.uniforms, world.pointer, world.calm);
    this.veil = createGhostMaterial(painting, this.uniforms);
    this.hollows = this.meshes.map((mesh) => {
      mesh.material = this.veil;
      this.outline(mesh, this.ink);
      const hollow = new SkinnedMesh(mesh.geometry, HOLLOW);
      hollow.bind(mesh.skeleton, mesh.bindMatrix);
      hollow.boundingSphere = mesh.boundingSphere;
      // depois de tudo que é opaco, para o cenário aparecer através dela
      hollow.renderOrder = 1;
      hollow.visible = false;
      mesh.parent!.add(hollow);
      return hollow;
    });
  }

  override cue(cue: PlantCue) {
    if (cue === 'exploded') this.explode();
    else if (cue === 'fading') {
      this.fadingFor = this.beats = 0;
      this.say('fade');
    }
  }

  /** A vida sai do peito de cada um e corre para a boca dela. */
  override drain(from: readonly Vector3[], full: number) {
    this.full = full;
    this.gulp = 1;
    this.fury = FURY;
    this.say('absorb');
    this.chests = from;
    this.sipping = SIP;
  }

  protected override get shadowSize() {
    return 0.85 * this.veil.opacity;
  }

  protected override onActionStart(action: PlantAction) {
    this.hasExploded = false;
    this.root.visible = true;
    if (action === 'attack') this.sayTied('gather');
    if (action !== 'plant') return;
    this.full = this.fury = 0;
    this.fadingFor = null;
  }

  protected override nextAction(): PlantAction {
    return this.action === 'attack' ? 'plant' : 'idle';
  }

  protected animate({ dt, time }: Frame) {
    // na batalha quem decide a hora são as regras
    if (!this.world.battle && this.action === 'attack' && this.actionTime >= BOOM_AT)
      this.explode();
    this.fury = Math.max(0, this.fury - dt);
    this.gulp = damp(this.gulp, 0, 7, dt);
    const isFurious = this.fury > 0 || this.action === 'attack';
    const { uHaunt } = this.uniforms;
    uHaunt.value = damp(uHaunt.value, isFurious ? 1 : 0, isFurious ? 16 : 7, dt);

    this.sip(dt);
    this.swell(time);
    this.fade(dt);
    this.heart.position.copy(this.above(0.62, 0.12));
    this.world.lights.shine({
      position: this.above(0.5, 0.5),
      color: LIGHT,
      intensity: this.root.visible ? (this.full * 1.5 + this.gulp * 0.7) * this.veil.opacity : 0,
    });
    this.eyeCenter.copy(this.above(0.63, 0.25));
    this.eyes.update(dt, {
      action: this.action,
      actionTime: this.actionTime,
      attackFace: SCREAM,
      comfort: this.comfort,
      camera: this.world.camera,
      center: this.eyeCenter,
      follow: this.fury > 0 ? this.chests[0] : undefined,
    });
  }

  /** Um fio de vida vai de cada zumbi até a boca dela. */
  private sip(dt: number) {
    if (this.sipping <= 0 || !this.root.visible) return;
    this.sipping -= dt;
    this.nextWisp -= dt;
    if (this.nextWisp > 0) return;
    this.nextWisp = WISP_EVERY * (this.world.calm ? 4 : 1);
    for (const chest of this.chests) {
      const position = chest.clone();
      position.x += dice.range(-0.16, 0.16);
      position.y += dice.range(-0.28, 0.28);
      position.z += 0.15;
      this.world.particles.spark({
        position,
        life: dice.range(0.55, 0.8),
        size: dice.range(0.05, 0.12),
        material: dice.pick(WISPS),
        attractor: this.heart,
      });
    }
  }

  /** Furiosa, ela cresce, se inclina para a presa e incha a cada gole. */
  private swell(time: number) {
    const haunt = this.uniforms.uHaunt.value;
    const size = 1 + GROWTH.fury * haunt + GROWTH.full * this.full + 0.05 * this.gulp;
    const body = this.rig.get('corpo');
    body.scale.multiplyScalar(size);
    body.scale.y *= 1 + 0.07 * haunt;
    // cresce para cima, sem entrar na terra
    body.position.y += 0.36 * (size - 1);
    this.rig.rotate('corpo', SIDE, -5 * haunt + Math.sin(time * 21) * 1.6 * haunt);
    this.rig.rotate('cabo', SIDE, 16 * haunt);
    this.rig.rotate('cauda', SIDE, Math.sin(time * 13) * 12 * haunt);
  }

  /** Na contagem ela vai sumindo e pisca cada vez mais depressa. */
  private fade(dt: number) {
    let opacity = 1;
    if (this.fadingFor !== null) {
      this.fadingFor += dt;
      const k = clamp(this.fadingFor / FUSE, 0, 1);
      const before = Math.floor(this.beats);
      this.beats += dt * lerp(1.2, 3, k);
      if (Math.floor(this.beats) > before && this.action !== 'attack') this.say('beat');
      const blink = this.world.calm ? 0 : 0.5 - 0.5 * Math.cos(this.beats * TAU);
      opacity = lerp(1, FAINTEST, k) * (1 - 0.28 * blink);
    }
    this.veil.opacity = this.ink.opacity = opacity;
    for (const hollow of this.hollows) hollow.visible = opacity < 1;
  }

  /** Quanto mais vida ela juntou, maior o estouro. */
  private explode() {
    if (this.hasExploded) return;
    this.hasExploded = true;
    this.releaseSound();
    this.root.visible = false;
    this.say('boom');
    const { calm, particles, blasts, quake, battle } = this.world;
    // no jardim a câmera está perto e não há ninguém para ferir
    const power = battle ? this.full : 0.2;
    blasts.at(this.above(0.5), lerp(0.7, 1.9, power), 'ghost');
    quake.kick(lerp(0.03, 0.1, power));
    particles.burst(this.above(0.4), {
      colors: SCRAPS,
      count: calm ? 3 : 20,
      speed: 2.6,
      lift: 4.8,
      size: 0.08,
    });
    const reach = lerp(2.5, 7, power);
    for (let i = 0; i < (calm ? 5 : 36); i++) {
      const angle = dice.range(0, TAU);
      const speed = dice.range(0.5, 1) * reach;
      particles.spark({
        position: this.above(0.45),
        velocity: new Vector3(
          Math.cos(angle) * speed,
          dice.range(-0.3, 3),
          Math.sin(angle) * speed * 0.7,
        ),
        life: dice.range(0.45, 0.95),
        size: dice.range(0.07, 0.19),
        material: WISPS[i % WISPS.length],
      });
    }
    for (let i = 0; i < (calm ? 3 : 14); i++) {
      const angle = (i / 14) * TAU;
      const velocity = new Vector3(
        Math.cos(angle) * reach * 0.5,
        0.5,
        Math.sin(angle) * reach * 0.3,
      );
      particles.puff(this.above(0.2), velocity, dice.range(0.6, 1.1), dice.range(0.16, 0.34));
    }
  }

  private above(height: number, ahead = 0) {
    const { x, z } = this.position;
    return this.world.lean.apply(new Vector3(x + ahead * 0.35, height, z + ahead));
  }
}
