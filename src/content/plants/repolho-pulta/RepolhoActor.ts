import { MathUtils, Quaternion, Vector3, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { damp, wrapAngle } from '@/core/math';
import { createEyeUniforms, EyeController, type Expression } from '@/engine/actors/EyeController';
import { PlantActor } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import {
  startledFace,
  startledTurn,
  type CatapultActor,
  type PokeScene,
} from '@/engine/behaviours/poke/PokeScene';
import { Startle } from '@/engine/behaviours/poke/Startle';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { LobShot } from '../LobShot';
import { CABBAGE_COLORS, createCabbage } from './cabbageShape';
import { createCabbageMaterial } from './materials';
import { THROW } from './measurements';

export interface RepolhoAssets {
  model: GLTF;
  painting: Texture;
}

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);
const YAW = MathUtils.degToRad(35);
/** Virado para arremessar: quase de lado, para o rosto continuar aparecendo. */
const AIM_YAW = MathUtils.degToRad(68);
/** Segundos do ataque em que ele fica virado para a fileira. */
const AIMING = 1.25;

export class RepolhoActor extends PlantActor implements CatapultActor {
  /** O cabo sai pelas costas. */
  readonly heldAngle = wrapAngle(YAW + Math.PI);
  override readonly crumbs = CABBAGE_COLORS;

  private readonly eyes: EyeController;
  private readonly eyeCenter = new Vector3();
  private readonly startle: Startle;
  private readonly turnQuaternion = new Quaternion();
  private windingUp = false;
  private released = false;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: RepolhoAssets,
  ) {
    super(world, species, id, {
      model,
      clips: {
        idle: 'Parada',
        attack: 'Arremesso',
        happy: 'Feliz',
        hurt: 'Dano',
        plant: 'Plantar',
      },
      handledBones: ['corpo', 'folhas', 'cabo1', 'cabo2', 'concha'],
      yaw: YAW,
      faceYaw: 0,
    });
    const uniforms = createEyeUniforms();
    this.eyes = new EyeController(uniforms, world.pointer, world.calm);
    this.startle = new Startle(this.root, this.rig, {
      body: 'corpo',
      leaves: 'folhas',
      arm: ['cabo1', 'cabo2'],
      cup: 'concha',
    });
    const material = createCabbageMaterial(painting, uniforms);
    for (const mesh of this.meshes) {
      mesh.material = material;
      this.outline(mesh);
    }
  }

  heldPoint(out: Vector3) {
    this.root.updateMatrixWorld(true);
    return out.setFromMatrixPosition(this.rig.get('repolho').matrixWorld);
  }

  protected override onActionStart() {
    this.windingUp = this.released = false;
  }

  protected animate(frame: Frame) {
    const scene = this.reaction?.role === 'startled' ? this.reaction.scene : null;
    this.updateTurn(frame.dt, scene);
    // o susto soma um pulo à altura, então ela volta ao chão a cada quadro
    const { x, z } = this.position;
    this.world.lean.apply(this.root.position.set(x, 0.012, z));
    this.startle.update(frame, scene, {
      inWater: false,
      faceAngle: this.restFaceAngle + this.turn,
    });
    this.updateThrow();
    this.updateEyes(frame.dt, scene);
  }

  private updateTurn(dt: number, scene: PokeScene | null) {
    let goal = { angle: 0, speed: 6 };
    if (this.action === 'attack' && this.actionTime < AIMING) {
      goal = { angle: AIM_YAW - this.restFaceAngle, speed: 11 };
    } else if (scene) goal = startledTurn(scene);
    this.turn = damp(this.turn, goal.angle, goal.speed, dt);
    this.rig
      .get('corpo')
      .quaternion.premultiply(this.turnQuaternion.setFromAxisAngle(UP, this.turn));
    // triste, ele deixa a franja cair
    this.rig.rotate('folhas', SIDE, 10 * (1 - this.comfort));
  }

  private updateThrow() {
    if (this.action !== 'attack') return;
    const time = this.actionTime;
    if (time >= THROW.windUp && time < THROW.release && !this.windingUp) {
      this.windingUp = true;
      this.sayTied('windup');
    }
    if (time < THROW.release || time >= THROW.regrow || this.released) return;
    this.released = true;
    this.releaseSound();
    this.say('throw');
    const cabbage = createCabbage();
    this.heldPoint(cabbage.position);
    this.world.projectiles.launch(new LobShot(this, cabbage, CABBAGE_COLORS));
  }

  private updateEyes(dt: number, scene: PokeScene | null) {
    const { x, z } = this.position;
    this.world.lean.apply(this.eyeCenter.set(x + 0.17, 0.32, z + 0.33));
    this.eyes.update(dt, {
      action: this.action,
      actionTime: this.actionTime,
      attackFace: throwFace(this.actionTime),
      reaction: scene && startledFace(scene),
      comfort: this.comfort,
      camera: this.world.camera,
      center: this.eyeCenter,
      follow: this.world.projectiles.latestFrom(this.id)?.object.position,
    });
  }
}

const throwFace = (time: number): Expression => ({
  angry: time < THROW.release ? 0.8 : 0,
  surprised: time >= THROW.release && time < 1 ? 0.7 : 0,
});
