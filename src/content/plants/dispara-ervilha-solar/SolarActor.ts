import {
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Vector3,
  type Texture,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { damp, smoothstep, TAU } from '@/core/math';
import { dice } from '@/core/random';
import { createEyeUniforms, EyeController, type Expression } from '@/engine/actors/EyeController';
import { PlantActor } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import { NeckStretch } from '@/engine/behaviours/poke/NeckStretch';
import { curiousFace, curiousTurn, type PokeScene } from '@/engine/behaviours/poke/PokeScene';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { createSunMaterials, createSunUniforms, type SunUniforms } from './materials';
import { FACE_YAW, MOUTH } from './measurements';
import { glowTexture, lightSprite, raysTexture, SPARKS, SunBall } from './sunBall';
import { SunShot } from './SunShot';

export interface SolarAssets {
  model: GLTF;
  painting: Texture;
}

const YAW = (14 * Math.PI) / 180;
const UP = new Vector3(0, 1, 0);

/** Momentos do tiro, em segundos. */
const SHOT = { charge: 0.16, fire: 1.02 };
const FLASH_TIME = 0.24;

export class SolarActor extends PlantActor {
  private readonly eyes: EyeController;
  private readonly eyeCenter = new Vector3();
  private readonly uniforms: SunUniforms;
  private readonly neck: NeckStretch;
  private readonly sideAxis = new Vector3(Math.cos(FACE_YAW), 0, -Math.sin(FACE_YAW));

  private readonly charging: SunBall;
  private readonly flash = lightSprite(raysTexture(), 6);
  private readonly groundGlow = new Mesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, opacity: 0 }),
  );
  private readonly light = new PointLight('#ffc845', 0, 4.2, 1.3);

  private glow = 0;
  private charge = 0;
  /** Cabeça erguida para mirar, de 0 a 1. */
  private aim = 0;
  private flashAge = Infinity;
  private nextSpark = 0;
  private isCharging = false;
  private hasFired = false;

  /** Leva do modelo parado para o osso da boca. */
  private readonly mouthInverse: Matrix4;
  private readonly mouthMatrix = new Matrix4();
  private readonly toTube = new Matrix3().set(
    ...([0, 1, 2].flatMap((c) => MOUTH.basis.map((row) => row[c])) as Parameters<Matrix3['set']>),
  );
  private readonly turnQuaternion = new Quaternion();
  private readonly mouthPoint = new Vector3();

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: SolarAssets,
  ) {
    super(world, species, id, {
      model,
      clips: { idle: 'Parada', attack: 'Atirar', happy: 'Feliz', hurt: 'Dano', plant: 'Plantar' },
      handledBones: ['caule', 'caule2', 'cabeca'],
      yaw: YAW,
      faceYaw: FACE_YAW,
      soilSize: 0.66,
    });

    const eyeUniforms = createEyeUniforms();
    this.uniforms = createSunUniforms(eyeUniforms);
    this.eyes = new EyeController(eyeUniforms, world.pointer, world.calm);
    const { body, face } = createSunMaterials(painting, this.uniforms);
    for (const mesh of this.meshes) {
      mesh.material = mesh.name.includes('rosto') ? face : body;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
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

    this.charging = new SunBall(world.time);
    this.charging.object.visible = this.flash.visible = false;
    this.groundGlow.renderOrder = 3;
    this.stage.add(this.charging.object, this.flash, this.groundGlow, this.light);
  }

  protected override onActionStart() {
    this.isCharging = this.hasFired = false;
  }

  protected animate(frame: Frame) {
    const scene = this.reaction?.role === 'curious' ? this.reaction.scene : null;
    this.updateTurn(frame.dt, scene);
    this.neck.update(frame.dt, scene);
    this.updateGlow(frame.dt);
    this.updateMouthShade();
    this.updateCharge(frame);
    this.updateShot(frame.dt);
    this.updateLight();
    this.updateEyes(frame.dt, scene);
  }

  // ---------- movimento

  private get shotTime() {
    return this.action === 'attack' ? this.actionTime : Infinity;
  }

  private updateTurn(dt: number, scene: PokeScene | null) {
    let goal = { angle: 0, speed: 5 };
    if (this.shotTime < 1.55) goal = { angle: Math.PI / 2 - this.restFaceAngle, speed: 9 };
    else if (scene) goal = curiousTurn(scene, this);
    this.turn = damp(this.turn, goal.angle, goal.speed, dt);
    this.aim = damp(this.aim, this.shotTime < 1.6 ? 1 : 0, 7, dt);
    this.rig
      .get('caule')
      .quaternion.premultiply(this.turnQuaternion.setFromAxisAngle(UP, this.turn));
    this.rig.rotate('cabeca', this.sideAxis, -17 * this.aim);
  }

  /** Boca no mundo. `ahead` anda para fora, na direção do tubo. */
  private readMouth(out: Vector3, ahead = 0) {
    const matrix = this.mouthMatrix
      .copy(this.rig.get('boca').matrixWorld)
      .multiply(this.mouthInverse);
    const [x, y, z] = MOUTH.direction;
    out.set(...MOUTH.center);
    out.x += x * ahead;
    out.y += y * ahead;
    out.z += z * ahead;
    return out.applyMatrix4(matrix);
  }

  // ---------- luz

  private updateGlow(dt: number) {
    const time = this.shotTime;
    const level = time < SHOT.fire ? smoothstep(time, SHOT.charge, 0.98) : 0;
    const glowGoal = time < SHOT.fire ? level : time < 1.16 ? 1.25 : 0;
    this.glow = damp(this.glow, glowGoal, glowGoal > this.glow ? 16 : 2.6, dt);
    this.charge = damp(this.charge, level, time < SHOT.fire ? 20 : 5, dt);
    this.uniforms.uGlow.value = Math.min(1.1, this.glow);
    this.uniforms.uCharge.value = this.charge;
  }

  private updateMouthShade() {
    this.root.updateMatrixWorld(true);
    this.readMouth(this.mouthPoint);
    const toModel = this.mouthMatrix.invert();
    this.uniforms.uSun.value
      .copy(this.world.sun)
      .transformDirection(toModel)
      .applyMatrix3(this.toTube);
  }

  private updateCharge({ dt, time }: Frame) {
    const shot = this.shotTime;
    const { object } = this.charging;
    object.visible = shot > 0.17 && shot < SHOT.fire;
    if (shot >= SHOT.charge && shot < 0.8 && !this.isCharging) {
      this.isCharging = true;
      this.sayTied('charge');
    }
    if (!object.visible) return;

    const size = 0.128 * smoothstep(shot, SHOT.charge, 0.98) * (1 + 0.05 * Math.sin(time * 26));
    this.readMouth(object.position, 0.015 + size * 0.72);
    object.scale.setScalar(Math.max(0.004, size));
    this.charging.spinRays(time * 2.4);

    // faíscas puxadas para a bola
    this.nextSpark -= dt;
    if (this.nextSpark > 0 || shot > 0.9 || this.world.calm) return;
    this.nextSpark = 0.032;
    const angle = dice.range(0, TAU);
    const from = new Vector3(Math.cos(angle), Math.sin(angle), dice.range(-0.6, 0.6));
    this.world.particles.spark({
      position: from.multiplyScalar(dice.range(0.34, 0.62)).add(object.position),
      life: 0.3,
      size: dice.range(0.012, 0.024),
      material: SPARKS[Math.floor(dice.range(0, 3))],
      attractor: object,
    });
  }

  private updateShot(dt: number) {
    const time = this.shotTime;
    if (time >= SHOT.fire && time !== Infinity && !this.hasFired) this.fire();
    this.flashAge += dt;
    const k = this.flashAge / FLASH_TIME;
    this.flash.visible = k < 1;
    if (k >= 1) return;
    this.flash.scale.setScalar(0.5 + 1.35 * Math.sqrt(k));
    this.flash.material.opacity = 1 - k * k;
    this.flash.material.rotation = k * 0.7;
  }

  private fire() {
    this.hasFired = true;
    this.releaseSound();
    this.say('shoot');
    const from = this.readMouth(new Vector3(), 0.015);
    this.world.projectiles.launch(new SunShot(this, from));
    this.flash.position.copy(from);
    this.flashAge = 0;
    if (this.world.calm) return;
    for (let i = 0; i < 14; i++) {
      const angle = dice.range(0, TAU);
      this.world.particles.spark({
        position: from,
        velocity: new Vector3(
          dice.range(1.2, 3.4),
          Math.cos(angle) * dice.range(0.5, 1.7),
          Math.sin(angle) * dice.range(0.5, 1.7),
        ),
        life: dice.range(0.22, 0.42),
        size: dice.range(0.018, 0.036),
        material: SPARKS[i % SPARKS.length],
      });
    }
  }

  /** Luz que pinta a grama: sai da boca e depois acompanha o tiro. */
  private updateLight() {
    const { light, groundGlow, glow } = this;
    const { z } = this.position;
    const shot = this.world.projectiles.latestFrom(this.id)?.object.position;
    light.position.copy(shot ?? this.mouthPoint);
    light.intensity = shot ? 1.5 : glow * 1.55;
    groundGlow.position.set(light.position.x, 0.128, shot ? shot.z : z + 0.1);
    groundGlow.scale.setScalar(shot ? 1.5 : 1.1 + 1.7 * glow);
    groundGlow.material.opacity = shot ? 0.5 : glow * 0.55;
    groundGlow.visible = groundGlow.material.opacity > 0.01;
  }

  // ---------- rosto

  private updateEyes(dt: number, scene: PokeScene | null) {
    const { x, z } = this.position;
    this.eyeCenter.set(x + 0.12, 0.72, z + 0.2);
    const shot = this.world.projectiles.latestFrom(this.id)?.object.position;
    this.eyes.update(dt, {
      action: this.action,
      actionTime: this.actionTime,
      attackFace: shotFace(this.actionTime),
      reaction: scene && curiousFace(scene),
      comfort: this.comfort,
      camera: this.world.camera,
      center: this.eyeCenter,
      follow: shot ?? (scene && scene.time < 0.8 ? scene.aim() : undefined),
    });
  }
}

const shotFace = (time: number): Expression => ({
  angry: time > 0.12 && time < 1 ? 0.85 : 0,
  surprised: time > 1 && time < 1.4 ? 1 : 0,
});
