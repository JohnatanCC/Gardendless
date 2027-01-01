import {
  Group,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Object3D,
  type SkinnedMesh,
  type Texture,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { damp } from '@/core/math';
import type { PlantAction } from '@/domain/types';
import { createEyeUniforms, EyeController, type Expression } from '@/engine/actors/EyeController';
import { PlantActor } from '@/engine/actors/PlantActor';
import type { PlantSpecies, PortraitPose } from '@/engine/actors/species';
import {
  startledFace,
  startledTurn,
  type CatapultActor,
  type PokeScene,
} from '@/engine/behaviours/poke/PokeScene';
import { Startle } from '@/engine/behaviours/poke/Startle';
import type { Frame } from '@/engine/frame';
import { withSmoothNormals } from '@/engine/render/cartoonMesh';
import { onlyDetail } from '@/engine/render/detail';
import { PLANT_PROP_INK } from '@/engine/render/ink';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { LobShot } from '../LobShot';
import { createBodyMaterial, createFaceMaterial } from './materials';
import { createUnderwaterLeaves } from './underwaterLeaves';

export interface EmaranhalgaAssets {
  model: GLTF;
  painting: Texture;
  eyeOutlines: Texture;
}

const DEG = Math.PI / 180;
const FACE_YAW = 19 * DEG;
/** O rosto fica para o mesmo lado que o da Repolho-pulta. */
const YAW = 16 * DEG;
const SCALE = 0.86;
const UP = new Vector3(0, 1, 0);
const SEAWEED_COLORS = ['#19c79a', '#0fae8e', '#7bd84a', '#0b7f78'];

/** Momentos do arremesso, em segundos. */
const THROW = { windUp: 0.02, release: 0.62, regrow: 1.33 };

export class EmaranhalgaActor extends PlantActor implements CatapultActor {
  readonly heldAngle = -1.47;

  private readonly eyes: EyeController;
  private readonly eyeCenter = new Vector3();
  private readonly startle: Startle;
  /** 0 = desbotada, 1 = cor viva. */
  private readonly vivid = { value: 0 };
  private readonly roots: Object3D[] = [];
  private readonly seaweed: Object3D[] = [];
  private readonly underwaterLeaves = createUnderwaterLeaves();
  private readonly seaweedCopy: () => Group;
  private readonly sideAxis = new Vector3(Math.cos(FACE_YAW), 0, -Math.sin(FACE_YAW));

  /** Quanto a postura de humor aparece; some durante o arremesso. */
  private posture = 1;
  private nextRipple = 1;
  private foam = 0;
  private windingUp = false;
  private released = false;

  // rascunhos de conta, para não criar objetos a cada quadro
  private readonly turnQuaternion = new Quaternion();
  private readonly inCup = new Matrix4();
  private readonly scratch = new Matrix4();
  private readonly vector = new Vector3();

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting, eyeOutlines }: EmaranhalgaAssets,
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
      handledBones: ['corpo', 'alga', 'folhas', 'braco1', 'braco2', 'concha'],
      yaw: YAW,
      faceYaw: FACE_YAW,
      scale: SCALE,
    });

    const eyeUniforms = createEyeUniforms();
    this.eyes = new EyeController(eyeUniforms, world.pointer, world.calm);
    this.startle = new Startle(this.root, this.rig, {
      body: 'corpo',
      leaves: 'folhas',
      arm: ['braco1', 'braco2'],
      cup: 'concha',
    });

    const body = createBodyMaterial(painting, this.vivid);
    const face = createFaceMaterial(eyeOutlines, eyeUniforms);
    let copy = () => new Group();
    for (const mesh of this.meshes) {
      if (mesh.name.includes('rosto')) {
        mesh.material = face;
        continue;
      }
      mesh.material = body;
      const outline = this.outline(mesh);
      if (mesh.name.includes('raizes')) this.roots.push(mesh, outline);
      if (mesh.name.includes('alga')) {
        this.seaweed.push(mesh, outline);
        const geometry = this.looseSeaweed(mesh);
        copy = () => {
          const solid = new Mesh(geometry, body);
          return new Group().add(solid, new Mesh(geometry, PLANT_PROP_INK));
        };
      }
    }
    this.seaweedCopy = copy;
    this.rig.get('corpo').add(this.underwaterLeaves);
  }

  heldPoint(out: Vector3) {
    this.root.updateMatrixWorld(true);
    return out.setFromMatrixPosition(this.rig.get('alga').matrixWorld);
  }

  override strikePose(pose: PortraitPose) {
    const undo = super.strikePose(pose);
    this.vivid.value = 1;
    return () => {
      undo();
      this.vivid.value = 0;
    };
  }

  protected override onActionStart() {
    this.windingUp = this.released = false;
  }

  /** Ela adora água: comemora assim que mergulha. */
  protected override nextAction(): PlantAction {
    return this.action === 'plant' && this.inWater ? 'happy' : 'idle';
  }

  protected override onPlaceChange() {
    this.roots.forEach((mesh) => (mesh.visible = !this.inWater));
    this.underwaterLeaves.visible = this.inWater;
    this.nextRipple = 0.9;
  }

  protected animate(frame: Frame) {
    const scene = this.reaction?.role === 'startled' ? this.reaction.scene : null;
    this.updateTurn(frame.dt, scene);
    this.updateFloating(frame);
    this.updatePosture(frame, scene);
    this.updateWater(frame.dt);
    this.updateThrow();
    this.updateEyes(frame.dt, scene);
  }

  // ---------- movimento

  private get throwTime() {
    return this.action === 'attack' ? this.actionTime : Infinity;
  }

  private updateTurn(dt: number, scene: PokeScene | null) {
    let goal = { angle: 0, speed: 6 };
    if (this.throwTime < 1.25) goal = { angle: Math.PI / 2 - FACE_YAW - YAW, speed: 11 };
    else if (scene) goal = startledTurn(scene);
    this.turn = damp(this.turn, goal.angle, goal.speed, dt);

    const turn = this.turnQuaternion.setFromAxisAngle(UP, this.turn);
    const seaweed = this.rig.get('alga');
    this.rig.get('corpo').quaternion.premultiply(turn);
    seaweed.quaternion.premultiply(turn);
    seaweed.position.applyQuaternion(turn);
  }

  private updateFloating({ time }: Frame) {
    const { x, z } = this.position;
    if (this.inWater) {
      this.root.position.set(
        x,
        this.world.pool.level - 0.125 * SCALE + Math.sin(time * 1.7) * 0.013,
        z,
      );
      this.world.lean.apply(this.root.position);
      this.root.rotation.x = -this.world.lean.angle + Math.sin(time * 1.25 + 0.6) * 0.022;
      this.root.rotation.z = Math.sin(time * 1.05) * 0.026;
    } else {
      this.world.lean.apply(this.root.position.set(x, 0.012, z));
      this.root.rotation.x = -this.world.lean.angle;
      this.root.rotation.z = 0;
    }
  }

  /** Erguida e viva quando está bem; caída e desbotada quando não está. */
  private updatePosture(frame: Frame, scene: PokeScene | null) {
    const { rig, sideAxis } = this;
    const good = (this.vivid.value = damp(this.vivid.value, this.comfort, 3.2, frame.dt));
    const bad = 1 - good;
    this.posture = damp(this.posture, this.throwTime < 1.35 ? 0 : 1, 9, frame.dt);

    this.root.updateMatrixWorld(true);
    this.inCup.copy(rig.get('concha').matrixWorld).invert().multiply(rig.get('alga').matrixWorld);
    rig.rotate('folhas', sideAxis, (bad * 7 - good * 8) * this.posture);
    rig.rotate('braco1', sideAxis, (good - bad) * 5 * this.posture);
    rig.rotate('braco2', sideAxis, (good * 11 - bad * 9) * this.posture);
    rig.rotate('concha', sideAxis, -(good * 6 + bad * 5) * this.posture);
    rig
      .get('folhas')
      .scale.multiply(this.vector.set(1, 1 + (good * 0.09 - bad * 0.05) * this.posture, 1));
    this.startle.update(frame, scene, {
      inWater: this.inWater,
      faceAngle: this.restFaceAngle + this.turn,
    });
    this.carrySeaweed();
  }

  /** A alga é solta do cabo no modelo, então acompanha a concha por aqui. */
  private carrySeaweed() {
    const { rig, scratch } = this;
    const seaweed = rig.get('alga');
    this.root.updateMatrixWorld(true);
    scratch
      .copy(seaweed.parent!.matrixWorld)
      .invert()
      .multiply(rig.get('concha').matrixWorld)
      .multiply(this.inCup)
      .decompose(seaweed.position, seaweed.quaternion, this.vector);
  }

  private updateWater(dt: number) {
    const { x, z } = this.position;
    const { pool } = this.world;
    const diving = this.action === 'plant' && this.actionTime < 0.3;
    this.foam = damp(this.foam, this.inWater && !diving ? 1 : 0, 7, dt);
    pool.setFloater(this.id, x - 0.02, z, 0.435 * SCALE, this.inWater ? this.foam : 0);
    if (!this.inWater) return;
    this.nextRipple -= dt;
    if (this.nextRipple < 0) {
      const resting = this.action === 'idle';
      pool.ripple(x, z, resting ? 0.85 : 1.15);
      this.nextRipple = resting ? 2.6 : 0.55;
    }
  }

  // ---------- arremesso

  private updateThrow() {
    const time = this.throwTime;
    if (time >= THROW.windUp && time < 0.5 && !this.windingUp) {
      this.windingUp = true;
      this.sayTied('windup');
    }
    const inTheAir = time >= THROW.release && time < THROW.regrow;
    if (inTheAir && !this.released) {
      this.released = true;
      this.releaseSound();
      this.say('throw');
      const copy = this.seaweedCopy();
      copy.position.copy(this.heldPoint(this.vector));
      copy.scale.copy(this.root.scale);
      this.rig.get('alga').getWorldQuaternion(copy.quaternion);
      this.world.projectiles.launch(new LobShot(this, copy, SEAWEED_COLORS));
    }
    this.seaweed.forEach((mesh) => (mesh.visible = !inTheAir));
  }

  /** Cópia da alga sem ossos, centrada nela mesma, para voar. */
  private looseSeaweed({ geometry, skeleton }: SkinnedMesh): BufferGeometry {
    const bone = skeleton.bones.indexOf(this.rig.get('alga'));
    const center = new Vector3().setFromMatrixPosition(skeleton.boneInverses[bone]);
    const loose = onlyDetail(geometry, 'far').translate(center.x, center.y, center.z);
    loose.deleteAttribute('skinIndex').deleteAttribute('skinWeight');
    return withSmoothNormals(loose);
  }

  // ---------- rosto

  private updateEyes(dt: number, scene: PokeScene | null) {
    const { x, z } = this.position;
    this.eyeCenter.set(x + 0.12, this.inWater ? 0.21 : 0.34, z + 0.2);
    this.world.lean.apply(this.eyeCenter);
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
  angry: time < 0.56 ? 1 : time < 1.5 ? 0.25 : 0,
  surprised: time > 0.56 && time < 0.95 ? 0.8 : 0,
});
