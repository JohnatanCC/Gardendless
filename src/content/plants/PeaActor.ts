import { MathUtils, Matrix4, Quaternion, Vector3, type Material, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { damp } from '@/core/math';
import {
  createEyeUniforms,
  EyeController,
  type Expression,
  type EyeUniforms,
} from '@/engine/actors/EyeController';
import { PlantActor } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import { NeckStretch } from '@/engine/behaviours/poke/NeckStretch';
import { curiousFace, curiousTurn, type PokeScene } from '@/engine/behaviours/poke/PokeScene';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { PEA_COLORS, PeaShot } from './PeaShot';
import type { StraightShot } from './StraightShot';

type Triple = readonly [number, number, number];

/** O que muda de uma ervilha para a outra. */
export interface PeaBody {
  model: GLTF;
  createMaterial(eyes: EyeUniforms): Material;
  mouth: { center: Triple; direction: Triple };
  /** Segundos do ataque em que cada ervilha sai da boca. */
  shots: readonly number[];
  /** Segundos do ataque em que ela fica virada para a fileira. */
  aiming: number;
  /** De meio lado: o ângulo em que o modelo foi feito para ser visto, em graus. */
  yaw: number;
  /** Virada para atirar: quase de lado, para os dois olhos continuarem aparecendo. */
  aimYaw: number;
  /** Rosto a cada instante do ataque. */
  attackFace(time: number): Expression;
}

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);

/** Planta de caule que cospe ervilhas. Serve para qualquer uma com os ossos caule, caule2, cabeca e boca. */
export class PeaActor extends PlantActor {
  private readonly eyes: EyeController;
  private readonly eyeCenter = new Vector3();
  private readonly neck: NeckStretch;
  /** Leva do modelo parado para o osso da boca. */
  private readonly mouthInverse: Matrix4;
  private readonly mouthMatrix = new Matrix4();
  private readonly turnQuaternion = new Quaternion();
  private readonly aimYaw: number;
  private fired = 0;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    private readonly body: PeaBody,
  ) {
    super(world, species, id, {
      model: body.model,
      clips: { idle: 'Parada', attack: 'Atirar', happy: 'Feliz', hurt: 'Dano', plant: 'Plantar' },
      handledBones: ['caule', 'caule2', 'cabeca'],
      yaw: MathUtils.degToRad(body.yaw),
      faceYaw: 0,
    });
    this.aimYaw = MathUtils.degToRad(body.aimYaw);
    const uniforms = createEyeUniforms();
    this.eyes = new EyeController(uniforms, world.pointer, world.calm);
    const material = body.createMaterial(uniforms);
    for (const mesh of this.meshes) {
      mesh.material = material;
      this.outline(mesh);
    }
    const { bones, boneInverses } = this.meshes[0].skeleton;
    this.mouthInverse = boneInverses[bones.indexOf(this.rig.get('boca'))];
    this.neck = new NeckStretch(
      this.root,
      this.rig,
      { base: 'caule', middle: 'caule2', head: 'cabeca' },
      (out) => this.readMouth(out),
    );
  }

  protected override onActionStart() {
    this.fired = 0;
  }

  protected animate({ dt }: Frame) {
    const scene = this.reaction?.role === 'curious' ? this.reaction.scene : null;
    this.updateTurn(dt, scene);
    this.neck.update(dt, scene);
    if (this.action === 'attack' && this.actionTime >= this.body.shots[this.fired]) this.fire();
    this.updateEyes(dt, scene);
  }

  /** Leva um ponto do mundo para o modelo parado, visto da boca. */
  protected toMouth(point: Vector3) {
    return point.applyMatrix4(this.readMouthMatrix().invert());
  }

  private updateTurn(dt: number, scene: PokeScene | null) {
    let goal = { angle: 0, speed: 5 };
    if (this.action === 'attack' && this.actionTime < this.body.aiming) {
      goal = { angle: this.aimYaw - this.restFaceAngle, speed: 14 };
    } else if (scene) goal = curiousTurn(scene, this);
    this.turn = damp(this.turn, goal.angle, goal.speed, dt);
    this.rig
      .get('caule')
      .quaternion.premultiply(this.turnQuaternion.setFromAxisAngle(UP, this.turn));
    // triste, ela deixa a cabeça cair
    this.rig.rotate('cabeca', SIDE, 14 * (1 - this.comfort));
  }

  private readMouthMatrix() {
    return this.mouthMatrix.copy(this.rig.get('boca').matrixWorld).multiply(this.mouthInverse);
  }

  /** Boca no mundo, um pouco para fora do tubo quando `ahead` é maior que zero. */
  protected readMouth(out: Vector3, ahead = 0) {
    const { center, direction } = this.body.mouth;
    const [x, y, z] = direction;
    return out
      .set(...center)
      .add({ x: x * ahead, y: y * ahead, z: z * ahead })
      .applyMatrix4(this.readMouthMatrix());
  }

  /** O que sai da boca, e as cores do respingo. */
  protected shotFrom(from: Vector3): { shot: StraightShot; colors: string[] } {
    return { shot: new PeaShot(this, from), colors: PEA_COLORS };
  }

  private fire() {
    this.fired++;
    this.root.updateMatrixWorld(true);
    const from = this.readMouth(new Vector3(), 0.02);
    this.say('shoot', {}, from);
    const { shot, colors } = this.shotFrom(from);
    this.world.projectiles.launch(shot);
    this.world.particles.burst(from, {
      colors,
      count: this.world.calm ? 0 : 4,
      speed: 0.8,
      lift: 0.8,
      size: 0.045,
    });
  }

  protected updateEyes(dt: number, scene: PokeScene | null) {
    const { x, z } = this.position;
    this.world.lean.apply(this.eyeCenter.set(x + 0.12, 0.7, z + 0.2));
    this.eyes.update(dt, {
      action: this.action,
      actionTime: this.actionTime,
      attackFace: this.body.attackFace(this.actionTime),
      reaction: scene && curiousFace(scene),
      comfort: this.comfort,
      camera: this.world.camera,
      center: this.eyeCenter,
      follow: scene && scene.time < 0.8 ? scene.aim() : undefined,
    });
  }
}

/** O que cada espécie baixa. */
export interface PeaAssets {
  model: GLTF;
  painting: Texture;
}
