import { Group, PerspectiveCamera, Vector3 } from 'three';
import { stage } from '@/core/stage';
import { Emitter } from '@/core/Emitter';
import { Scheduler } from '@/core/Scheduler';
import type { Battle } from '@/domain/battle/Battle';
import type { HitResult } from '@/domain/battle/training';
import type { GardenMap, PlantAction } from '@/domain/types';
import { PointerWatcher } from '../actors/EyeController';
import type { PlantActor } from '../actors/PlantActor';
import type { AudioEngine } from '../audio/AudioEngine';
import { disposeObject } from '../render/cartoonMesh';
import { BattleStage } from '../battle/BattleStage';
import { BATTLE_LEAN, NO_LEAN, type Lean } from '../battle/lean';
import { Blasts } from '../effects/Blasts';
import { GlowLights } from '../effects/GlowLights';
import { ParticleSystem } from '../effects/ParticleSystem';
import { ProjectileSystem } from '../effects/ProjectileSystem';
import { Quake } from '../effects/Quake';
import type { Frame, Uniform } from '../frame';
import { InteractionSystem, type InteractionDefinition } from '../interactions/InteractionSystem';
import { Pool } from '../pool/Pool';
import { GroundShadows } from './GroundShadows';
import { PlantedMask } from './PlantedMask';

/** O que o mundo conta para fora. O motor não conhece React nem a store. */
export interface WorldEvents {
  action: { plantId: string; action: PlantAction };
  speech: { plantId: string; text: string; seconds: number };
  /** O que um tiro fez no zumbi do almanaque. */
  training: { result: HitResult };
  /** Depois de cada quadro, com tudo já no lugar. */
  frame: Frame;
}

interface WorldOptions {
  /** O som do jogo, um só para todos os mundos. */
  audio: AudioEngine;
  interactions: readonly InteractionDefinition<PlantActor>[];
  /** Menos movimento, para quem pede isso no sistema. */
  calm?: boolean;
  /** As regras da fase, quando este mundo é uma batalha. */
  battle?: Battle | null;
}

const LONGEST_STEP = 0.05;

/** Junta os sistemas do jogo e roda todos na mesma ordem, a cada quadro. */
export class GardenWorld {
  /** Projéteis, partículas e luzes. Cenário e plantas entram em cena pelo React. */
  readonly object = new Group();
  readonly events = new Emitter<WorldEvents>();
  readonly time: Uniform<number> = { value: 0 };
  /** Quanto a névoa recuou para mostrar os zumbis da fase, de 0 a 1. */
  readonly clearing: Uniform<number> = { value: 0 };
  readonly scheduler = new Scheduler();
  readonly audio: AudioEngine;
  readonly pointer = new PointerWatcher();
  readonly projectiles = new ProjectileSystem();
  readonly lights = new GlowLights();
  readonly blasts = new Blasts(this);
  readonly quake: Quake;
  readonly planted: PlantedMask;
  readonly pool: Pool;
  readonly shadows: GroundShadows;
  readonly particles: ParticleSystem;
  readonly interactions: InteractionSystem<PlantActor>;
  readonly calm: boolean;
  /** A batalha em andamento, ou `null` no jardim. */
  readonly battle: BattleStage | null;
  /** Quanto as plantas e os zumbis deitam para aparecer de frente. No jardim, nada. */
  readonly lean: Lean;
  /** Trocada pela câmera da cena assim que ela existe. */
  camera = new PerspectiveCamera();

  private readonly actors = new Map<string, PlantActor>();
  private readonly projected = new Vector3();
  private timeScale = 1;

  constructor(
    readonly map: GardenMap,
    { audio, interactions, calm = false, battle = null }: WorldOptions,
  ) {
    this.audio = audio;
    this.calm = calm;
    this.quake = new Quake({ calm });
    this.lean = battle ? BATTLE_LEAN : NO_LEAN;
    this.planted = new PlantedMask(map.grid);
    this.pool = new Pool(map, this.time);
    this.shadows = new GroundShadows(this.pool.contains, { flatness: battle ? 0.6 : 1 });
    this.particles = new ParticleSystem(this.pool);
    this.interactions = new InteractionSystem(interactions);
    this.object.add(
      this.shadows.object,
      this.projectiles.object,
      this.particles.object,
      this.blasts.object,
      this.lights.object,
    );
    this.battle = battle && new BattleStage(this, battle);
    if (this.battle) this.object.add(this.battle.object);
  }

  /** Liga o que depende do navegador. Devolve a função que desliga. */
  start() {
    const stops = [this.pointer.start()];
    if (this.battle) stops.push(this.battle.start());
    return () => {
      stops.forEach((stop) => stop());
      this.scheduler.clear();
      this.interactions.stopAll();
      this.audio.hush();
    };
  }

  /** Devolve a memória de vídeo do que é só deste mundo. Se ele voltar à cena, ela é ocupada de novo sozinha. */
  release() {
    disposeObject(this.pool.object, { textures: true });
    this.planted.dispose();
  }

  // ---------- plantas

  addActor(actor: PlantActor) {
    this.actors.set(actor.id, actor);
    return () => {
      this.actors.delete(actor.id);
      actor.leave();
    };
  }

  actor(id: string | null | undefined) {
    return id ? this.actors.get(id) : undefined;
  }

  /** Quantas plantas já carregaram, mesmo as que ainda não brotaram. */
  get actorCount() {
    return this.actors.size;
  }

  get readyActors() {
    return [...this.actors.values()].filter((actor) => actor.ready);
  }

  // ---------- tempo

  setTimeScale(timeScale: number) {
    this.timeScale = timeScale;
    this.audio.setTimeScale(timeScale);
  }

  step(realDt: number) {
    const dt = Math.min(realDt, LONGEST_STEP) * this.timeScale;
    this.time.value += this.calm ? dt * 0.25 : dt;
    const frame: Frame = { dt, time: this.time.value };
    const actors = this.readyActors;

    this.scheduler.update(dt);
    this.pool.update(frame);
    this.shadows.clear();
    this.interactions.update(dt, actors);
    this.battle?.update(frame);
    actors.forEach((actor) => actor.update(frame));
    this.projectiles.update(frame);
    this.projectiles.castShadows(this.shadows, this.lean);
    this.particles.update(frame);
    this.blasts.update(frame);
    this.quake.update(dt);
    this.lights.update();
    this.events.emit('frame', frame);
  }

  // ---------- som

  /** Som da batalha, vindo de um ponto do gramado. */
  sound(name: string, from?: Vector3) {
    this.audio.play(`battle/${name}`, { pan: from ? this.panOf(from) : 0 });
  }

  // ---------- tela

  /** Lado da tela em que o ponto aparece, de -1 a 1. */
  panOf(point: Vector3) {
    return this.projected.copy(point).project(this.camera).x;
  }

  /** Ponto do mundo em pixels, a partir do canto do jogo. */
  toScreen(x: number, y: number, z: number) {
    this.projected.set(x, y, z).project(this.camera);
    const { width, height } = stage();
    return {
      x: ((this.projected.x + 1) / 2) * width,
      y: ((1 - this.projected.y) / 2) * height,
    };
  }
}
