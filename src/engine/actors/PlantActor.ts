import {
  AnimationMixer,
  Box3,
  Euler,
  Group,
  LoopOnce,
  Quaternion,
  SkinnedMesh,
  Sphere,
  Vector3,
  type AnimationAction,
  type Material,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneModel } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { damp } from '@/core/math';
import { seedFrom } from '@/core/random';
import { comfort } from '@/domain/comfort';
import { cellCenter, terrainAt } from '@/domain/grid';
import type { Cell, CommonAction, PlantAction, SpecialAction } from '@/domain/types';
import type { PlayingSound, PlayOptions } from '../audio/AudioEngine';
import type { PlantReaction } from '../behaviours/reactions';
import type { Frame } from '../frame';
import { followDetail, type Detail } from '../render/detail';
import { PLANT_INK } from '../render/ink';
import type { GardenWorld } from '../world/GardenWorld';
import { BoneRig } from './BoneRig';
import { createSoilMound } from './soilMound';
import type { PlantSpecies, PortraitPose } from './species';

const FADE = 0.12;
/** Daqui para trás, a planta aparece pequena e usa o modelo simplificado. */
const FAR = 7;
/** Espaço que uma planta ocupa em qualquer pose, com folga. Fora da tela, ela não é desenhada. */
const REACH = new Sphere(new Vector3(0, 0.7, 0), 1.8);
/** De frente, as plantas parecem mais altas; menores, elas não cobrem a fileira de trás. */
const BATTLE_SIZE = { plant: 0.94, soil: 0.7 };
/** O monte de terra é igual para todas as plantas. */
const SOIL_SIZE = 0.7;
const SOIL_DUST = ['#a5684a', '#8c5239', '#c08058'];
export const SPLASH_COLORS = ['#ffffff', '#8fe6f0', '#4fc6de'];

/**
 * Engoliu um zumbi, terminou de mastigar, a mina armou ou explodiu; entrou na terra, saiu dela ou feriu
 * quem estava em cima; começou a contagem de quem suga vida; o próximo tiro sai carregado.
 */
export type PlantCue =
  | 'caught'
  | 'digested'
  | 'armed'
  | 'exploded'
  | 'fading'
  | 'burrowed'
  | 'surfaced'
  | 'stabbed'
  | 'charged'
  | 'aimedHigh'
  | 'aimedLow';

export interface ActorSetup {
  model: GLTF;
  /** Nome da animação do modelo para cada ação do jogo. */
  clips: Record<CommonAction, string> & Partial<Record<SpecialAction, string>>;
  /** Ossos que o código mexe por cima da animação. */
  handledBones: readonly string[];
  /** Giro da planta inteira ao ser plantada, em radianos. */
  yaw: number;
  /** Para onde o rosto aponta dentro do modelo, em radianos. */
  faceYaw: number;
  /** Tamanho em relação ao do arquivo do modelo. */
  scale?: number;
}

/**
 * Uma planta viva em cena: modelo, animação, som e lugar. Cada espécie estende esta classe
 * e escreve só o que tem de particular em `animate`.
 */
export abstract class PlantActor {
  /** Tudo o que ela põe em cena. É isto que entra no jardim. */
  readonly stage = new Group();
  /** O corpo, que se move e se anima. */
  readonly root = new Group();
  /** O que ela está sentindo por causa de uma vizinha. Quem escreve aqui é a interação. */
  reaction: PlantReaction | null = null;
  /** Cores do que voa dela a cada mordida. */
  readonly crumbs: string[] = ['#5fae3c', '#3f8f35', '#8fce55'];

  protected readonly rig: BoneRig;
  protected readonly meshes: SkinnedMesh[] = [];
  /** Quanto ela já virou em relação à posição de descanso, em radianos. */
  protected turn = 0;
  protected readonly yaw: number;
  protected readonly faceYaw: number;

  private detail: Detail = 'near';
  private readonly currentDetail = () => this.detail;
  private readonly mixer: AnimationMixer;
  private readonly animations = new Map<PlantAction, AnimationAction>();
  private readonly soil: Group;
  private readonly soilSize: number;
  private readonly scale: number;
  private readonly size: number;
  private readonly shadowRadius: number;
  private tiedSound: PlayingSound | null = null;
  private currentCell: Cell = { col: 0, row: 0 };
  private currentAction: PlantAction = 'idle';
  private isReady = false;
  private hasActed = false;
  private shake = 0;

  constructor(
    readonly world: GardenWorld,
    readonly species: PlantSpecies,
    readonly id: string,
    { model, clips, handledBones, yaw, faceYaw, scale = 1 }: ActorSetup,
  ) {
    this.yaw = yaw;
    this.faceYaw = faceYaw;
    this.soilSize = SOIL_SIZE * (world.battle ? BATTLE_SIZE.soil : 1);
    this.scale = scale;
    this.size = scale * (world.battle ? BATTLE_SIZE.plant : 1);
    this.soil = createSoilMound(seedFrom(id));
    this.soil.scale.setScalar(this.soilSize);
    // visto quase de cima, o monte redondo não combinaria com a planta de frente
    if (world.battle) this.soil.scale.z *= 0.6;
    this.soil.visible = this.root.visible = false;
    this.stage.add(this.soil, this.root);

    const scene = cloneModel(model.scene);
    this.root.add(scene);
    this.root.rotation.set(-world.lean.angle, yaw, 0);
    this.root.scale.setScalar(this.size);
    this.rig = new BoneRig(scene, handledBones);
    scene.traverse((object) => {
      if (!(object instanceof SkinnedMesh)) return;
      object.boundingSphere = REACH;
      followDetail(object, this.currentDetail);
      this.meshes.push(object);
    });
    this.shareSkeleton();
    this.shadowRadius = footprint(this.meshes) * this.size;

    this.mixer = new AnimationMixer(scene);
    for (const [action, clipName] of Object.entries(clips) as [PlantAction, string][]) {
      const clip = model.animations.find(({ name }) => name === clipName);
      if (!clip) throw new Error(`"${species.name}" não tem a animação "${clipName}".`);
      const animation = this.mixer.clipAction(clip);
      if (action !== 'idle') {
        animation.setLoop(LoopOnce, 1);
        animation.clampWhenFinished = true;
      }
      this.animations.set(action, animation);
    }
    this.mixer.addEventListener('finished', ({ action }) => {
      if (action === this.animations.get(this.currentAction)) this.perform(this.nextAction());
    });
  }

  // ---------- estado

  get cell() {
    return this.currentCell;
  }
  get position() {
    return cellCenter(this.world.map.grid, this.currentCell);
  }
  get inWater() {
    return terrainAt(this.world.map, this.currentCell) === 'water';
  }
  /** 0 = murcha, 1 = no lugar que ela ama. */
  get comfort() {
    // na batalha todas lutam com vontade, em qualquer terreno
    if (this.world.battle) return 1;
    return comfort(this.species, { terrain: terrainAt(this.world.map, this.currentCell) });
  }
  get action() {
    return this.currentAction;
  }
  /** Segundos desde o começo da ação atual. */
  get actionTime() {
    return this.animations.get(this.currentAction)!.time;
  }
  get ready() {
    return this.isReady;
  }
  /** Livre para uma interação com a vizinha. */
  get isIdle() {
    return this.isReady && this.currentAction === 'idle';
  }
  /** Direção do rosto no mundo, sem contar o giro do momento. */
  get restFaceAngle() {
    return this.yaw + this.faceYaw;
  }

  // ---------- ordens

  /** Entra no jardim, brotando. */
  appear(cell: Cell) {
    this.placeAt(cell);
    this.isReady = this.root.visible = true;
    this.soil.visible = !this.inWater;
    this.perform('plant');
  }

  /** Muda de quadrado e brota de novo no lugar novo. */
  moveTo(cell: Cell) {
    this.world.planted.set(this.currentCell, 0);
    this.placeAt(cell);
    this.turn = 0;
    this.soil.visible = !this.inWater;
    this.perform('plant');
  }

  /** `voice` troca o som padrão da ação. */
  perform(action: PlantAction, voice?: string) {
    // a volta para a animação parada é o fim natural da ação, então o som termina sozinho
    if (action !== 'idle') this.tiedSound?.stop();
    this.tiedSound = null;

    const previous = this.animations.get(this.currentAction)!;
    const next = this.animations.get(action)!;
    const blends = this.hasActed && previous !== next;
    if (blends) previous.fadeOut(FADE);
    next.reset().setEffectiveWeight(1);
    if (blends) next.fadeIn(FADE);
    next.play();
    this.hasActed = true;
    this.currentAction = action;
    this.onActionStart(action);

    const sound = voice ?? this.voiceFor(action);
    if (sound) this.sayTied(sound);
    if (action === 'plant') this.world.scheduler.after(0.19, () => this.kickUpGround());
    this.world.events.emit('action', { plantId: this.id, action });
  }

  /** Recusa um lugar: faz que não e explica. */
  refuse() {
    this.perform('hurt', 'refuse' in this.species.sounds ? 'refuse' : undefined);
    if (this.species.refusal) this.speak(this.species.refusal, 1.9);
  }

  /** Balãozinho de fala. */
  speak(text: string, seconds: number) {
    this.world.events.emit('speech', { plantId: this.id, text, seconds });
  }

  update(frame: Frame) {
    this.rig.restore();
    this.mixer.update(frame.dt);
    this.rig.capture();
    this.animate(frame);
    this.shake = damp(this.shake, 0, 9, frame.dt);
    this.stage.position.x = Math.sin(frame.time * 55) * 0.035 * this.shake;
    if (this.root.visible) {
      const { x, z } = this.position;
      this.world.shadows.cast(x, z, this.shadowRadius * this.shadowSize);
    }
    const distance = this.world.camera.position.distanceTo(this.root.position);
    this.detail = distance > FAR ? 'far' : 'near';
  }

  // ---------- batalha

  /** Levou uma mordida: treme no lugar, sem interromper o que estava fazendo. `left` é a vida, de 1 a 0. */
  flinch(_left: number) {
    this.shake = 1;
  }

  /** Aviso das regras sobre algo que só algumas plantas fazem. */
  cue(_cue: PlantCue) {}

  /** Sugou a vida de quem está nesses pontos. `full` vai de 0 a 1, quando ela enche. */
  drain(_from: readonly Vector3[], _full: number) {}

  /** Onde fica a boca, para quem engole zumbis. */
  bitePoint(): Vector3 {
    const { x, z } = this.position;
    return this.world.lean.apply(new Vector3(x, 0.6, z));
  }

  // ---------- som

  /** Som que sai da planta (ou de `from`). */
  say(name: string, options: PlayOptions = {}, from?: Vector3) {
    const pan = this.world.panOf(from ?? this.root.position);
    return this.world.audio.play(`${this.species.id}/${name}`, { pan, ...options });
  }

  /** Som preso à ação: para se ela for interrompida e estica na câmera lenta. */
  protected sayTied(name: string) {
    this.tiedSound = this.say(name, { tied: true });
  }

  /** A partir daqui o som não para mais com a ação (o golpe já saiu). */
  protected releaseSound() {
    this.tiedSound = null;
  }

  /** Sai do jardim: devolve a grama e silencia. */
  leave() {
    this.tiedSound?.stop();
    this.world.planted.set(this.currentCell, 0);
    this.world.pool.setFloater(this.id, 0, 0, 0, 0);
  }

  // ---------- o que cada espécie define

  /** Movimentos por cima da animação, a cada quadro. */
  protected abstract animate(frame: Frame): void;
  protected onActionStart(_action: PlantAction) {}
  protected onPlaceChange() {}
  /** Quanto da sombra aparece, de 0 a 1. */
  protected get shadowSize() {
    return 1;
  }
  /** Ação que vem depois da atual. */
  protected nextAction(): PlantAction {
    return 'idle';
  }

  // ---------- retrato

  /** Congela a planta na pose do retrato. Devolve a função que desfaz. Só antes de `appear`. */
  strikePose({ time, yaw = this.yaw, bend = {}, follow }: PortraitPose): () => void {
    const { root, rig, mixer } = this;
    const position = root.position.clone();
    root.position.set(0, 0, 0);
    root.rotation.set(0, yaw, 0);
    root.scale.setScalar(this.scale);
    root.visible = true;
    this.animations.get('idle')!.reset().play();
    mixer.setTime(time);

    const undo: (() => void)[] = [];
    let attach = () => {};
    if (follow) {
      root.updateMatrixWorld(true);
      const bone = rig.get(follow.bone);
      const to = rig.get(follow.to);
      const relative = to.matrixWorld.clone().invert().multiply(bone.matrixWorld);
      const rest = bone.clone(false);
      undo.push(() => bone.copy(rest, false));
      attach = () =>
        bone
          .parent!.matrixWorld.clone()
          .invert()
          .multiply(to.matrixWorld)
          .multiply(relative)
          .decompose(bone.position, bone.quaternion, bone.scale);
    }
    for (const [name, angles] of Object.entries(bend)) {
      const bone = rig.get(name);
      const rest = bone.quaternion.clone();
      bone.quaternion.premultiply(new Quaternion().setFromEuler(new Euler(...angles)));
      undo.push(() => bone.quaternion.copy(rest));
    }
    root.updateMatrixWorld(true);
    attach();
    root.updateMatrixWorld(true);

    return () => {
      undo.forEach((run) => run());
      mixer.stopAllAction();
      root.visible = false;
      root.position.copy(position);
      root.rotation.set(-this.world.lean.angle, this.yaw, 0);
      root.scale.setScalar(this.size);
    };
  }

  // ---------- por dentro

  /** Peças com os mesmos ossos calculam a pose uma vez só, em vez de uma por peça. */
  private shareSkeleton() {
    const [first, ...others] = this.meshes;
    for (const mesh of others) {
      const { bones, boneInverses } = mesh.skeleton;
      const same =
        bones.length === first.skeleton.bones.length &&
        bones.every((bone, i) => bone === first.skeleton.bones[i]) &&
        boneInverses.every((inverse, i) => inverse.equals(first.skeleton.boneInverses[i]));
      if (same) mesh.bind(first.skeleton, mesh.bindMatrix);
    }
  }

  /** Contorno de uma malha com ossos. */
  protected outline(mesh: SkinnedMesh, ink: Material = PLANT_INK) {
    const outline = new SkinnedMesh(mesh.geometry, ink);
    outline.bind(mesh.skeleton, mesh.bindMatrix);
    outline.boundingSphere = REACH;
    followDetail(outline, this.currentDetail);
    mesh.parent!.add(outline);
    return outline;
  }

  private placeAt(cell: Cell) {
    this.currentCell = cell;
    const { x, z } = this.position;
    this.world.lean.apply(this.root.position.set(x, 0.012, z));
    this.soil.position.set(x, 0, z);
    this.world.planted.set(cell, this.inWater ? 0 : this.soilSize);
    this.onPlaceChange();
  }

  private voiceFor(action: PlantAction) {
    if (action === 'happy' || action === 'hurt') return action;
    if (action === 'plant') return this.inWater ? 'splash' : 'planted';
    return null;
  }

  private kickUpGround() {
    const { world, inWater, soilSize } = this;
    const { x, z } = this.position;
    if (inWater) {
      world.particles.burst(new Vector3(x, world.pool.level + 0.05, z), {
        colors: SPLASH_COLORS,
        count: world.calm ? 5 : 24,
        speed: 1.15,
        lift: 3.6,
        size: 0.055,
      });
      world.pool.ripple(x, z, 1.5);
      world.scheduler.after(0.2, () => world.pool.ripple(x, z, 1.1));
    } else {
      world.particles.burst(new Vector3(x, 0.05, z), {
        colors: SOIL_DUST,
        count: world.calm ? 0 : 16,
        speed: 1.5 * soilSize,
        lift: 2.4,
        size: 0.05,
      });
    }
  }
}

/** Raio do círculo que o corpo ocupa visto de cima, na média dos dois lados. */
function footprint(meshes: readonly SkinnedMesh[]) {
  const box = new Box3();
  for (const { geometry } of meshes) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    box.union(geometry.boundingBox!);
  }
  const size = box.getSize(new Vector3());
  return (size.x + size.z) / 4;
}
