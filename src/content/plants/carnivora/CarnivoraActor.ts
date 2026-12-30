import { MathUtils, Quaternion, Vector3, type Material } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clamp, damp } from '@/core/math';
import { PlantActor } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import type { PlantAction } from '@/domain/types';

export interface CarnivoraAssets {
  model: GLTF;
  material: Material;
}

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);
/** De meio lado, para o cabo aparecer atrás da cabeça. */
const YAW = MathUtils.degToRad(42);
const DROOL = ['#e3b8ff', '#b96be0', '#ffffff'];

/** Momento em que a boca fecha no bote, em segundos. */
const SNAP = 0.54;
/** Voltas da mastigação no jardim. Cada volta tem duas mordidas. */
const CHEWS = 3;
const CHEW_BITES = [0.02, 0.5];

/** Ela não tem olhos: em vez de olhar, vira a cabeça e "fareja" o mouse. */
export class CarnivoraActor extends PlantActor {
  private chews = 0;
  /** Boca vazia ou com um zumbi de verdade. No jardim ela só faz de conta. */
  private meal: 'pretend' | 'none' | 'zombie' = 'pretend';
  private hasSnapped = false;
  private bitesHeard = 0;
  private readonly sniff = { side: 0, up: 0 };
  private readonly point = new Vector3();
  private readonly turnQuaternion = new Quaternion();

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, material }: CarnivoraAssets,
  ) {
    super(world, species, id, {
      model,
      clips: {
        idle: 'Parada',
        attack: 'Morder',
        chew: 'Mastigar',
        swallow: 'Engolir',
        happy: 'Feliz',
        hurt: 'Dano',
        plant: 'Plantar',
      },
      handledBones: ['caule1', 'cabeca'],
      yaw: YAW,
      faceYaw: 0,
      soilSize: 0.8,
    });
    for (const mesh of this.meshes) {
      mesh.material = material;
      mesh.castShadow = true;
      this.outline(mesh);
    }
  }

  protected override onActionStart(action: PlantAction) {
    this.hasSnapped = false;
    this.bitesHeard = 0;
    if (action === 'attack') {
      this.chews = 0;
      this.meal = this.world.battle ? 'none' : 'pretend';
      this.sayTied('windup');
    } else if (action === 'chew') this.chews++;
    else if (action === 'swallow') this.sayTied('swallow');
  }

  /** Bote, mastigação e só então engole. */
  protected override nextAction(): PlantAction {
    const { action, meal } = this;
    if (action === 'attack') return meal === 'none' ? 'idle' : 'chew';
    if (action === 'chew') return meal === 'zombie' || this.chews < CHEWS ? 'chew' : 'swallow';
    return 'idle';
  }

  override cue(cue: 'caught' | 'digested') {
    this.meal = cue === 'caught' ? 'zombie' : 'none';
    if (cue === 'digested') this.perform('swallow');
  }

  override bitePoint() {
    this.root.updateMatrixWorld(true);
    return this.rig.get('lingua1').getWorldPosition(new Vector3());
  }

  protected animate({ dt }: Frame) {
    this.updateTurn(dt);
    this.updateSniff(dt);
    if (this.action === 'attack' && this.actionTime >= SNAP && !this.hasSnapped) this.snap();
    if (this.action === 'chew' && this.actionTime >= CHEW_BITES[this.bitesHeard]) {
      this.bitesHeard++;
      // com um zumbi na boca são 40 segundos: o som fica só no começo e de vez em quando
      if (this.chews <= CHEWS || this.chews % 6 === 0) this.say('chew');
    }
  }

  /** No bote ela se vira para a fileira e volta devagar enquanto mastiga. */
  private updateTurn(dt: number) {
    const attacking = this.action === 'attack';
    const goal = attacking ? Math.PI / 2 - this.restFaceAngle : 0;
    this.turn = damp(this.turn, goal, attacking ? 12 : 3.5, dt);
    this.rig
      .get('caule1')
      .quaternion.premultiply(this.turnQuaternion.setFromAxisAngle(UP, this.turn));
  }

  private updateSniff(dt: number) {
    const { pointer, camera } = this.world;
    const { sniff } = this;
    let side = 0;
    let up = 0;
    if (this.isIdle && pointer.isRecent()) {
      this.point.copy(this.root.position).setY(0.7).project(camera);
      side = clamp((pointer.x - this.point.x) * 1.5 * camera.aspect, -1, 1);
      up = clamp((pointer.y - this.point.y) * 1.5, -1, 1);
    }
    sniff.side = damp(sniff.side, side, 6, dt);
    sniff.up = damp(sniff.up, up, 6, dt);
    this.rig.rotate('cabeca', SIDE, -13 * sniff.up);
    this.rig.rotate('cabeca', UP, 24 * sniff.side);
  }

  private snap() {
    this.hasSnapped = true;
    this.releaseSound();
    this.point.copy(this.bitePoint());
    this.say('bite', {}, this.point);
    this.world.particles.burst(this.point.clone(), {
      colors: DROOL,
      count: this.world.calm ? 0 : 9,
      speed: 1.1,
      lift: 1.5,
      size: 0.028,
    });
  }
}
