import { MathUtils, Matrix4, Vector3, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { damp, smoothstep, TAU } from '@/core/math';
import { dice } from '@/core/random';
import { createEyeUniforms, EyeController, type Expression } from '@/engine/actors/EyeController';
import { PlantActor } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { SPARKS } from '@/engine/effects/sunBall';
import { GardenSun } from './GardenSun';
import { createSunflowerMaterial, type SunflowerUniforms } from './materials';
import { FACE, SUN_AT } from './measurements';

export interface GirassolAssets {
  model: GLTF;
  painting: Texture;
}

const SIDE = new Vector3(1, 0, 0);
/** Um pouco virado para a direita, com o rosto inteiro aparecendo. */
const YAW = MathUtils.degToRad(24);

export class GirassolActor extends PlantActor {
  private readonly eyes: EyeController;
  private readonly uniforms: SunflowerUniforms;
  private readonly eyeCenter = new Vector3();
  private readonly facePoint = new Vector3();
  /** Leva do modelo parado para o osso da cabeça. */
  private readonly headInverse: Matrix4;
  private readonly headMatrix = new Matrix4();
  private glow = 0;
  private hasShone = false;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: GirassolAssets,
  ) {
    super(world, species, id, {
      model,
      clips: { idle: 'Parada', attack: 'Sol', happy: 'Feliz', hurt: 'Dano', plant: 'Plantar' },
      handledBones: ['cabeca'],
      yaw: YAW,
      faceYaw: 0,
    });
    this.uniforms = { ...createEyeUniforms(), uGlow: { value: 0 } };
    this.eyes = new EyeController(this.uniforms, world.pointer, world.calm);
    const material = createSunflowerMaterial(painting, this.uniforms);
    for (const mesh of this.meshes) {
      mesh.material = material;
      this.outline(mesh);
    }
    const { bones, boneInverses } = this.meshes[0].skeleton;
    this.headInverse = boneInverses[bones.indexOf(this.rig.get('cabeca'))];
  }

  protected override onActionStart() {
    this.hasShone = false;
  }

  protected animate({ dt }: Frame) {
    // triste, ele deixa a cabeça cair
    this.rig.rotate('cabeca', SIDE, 14 * (1 - this.comfort));
    this.updateGlow(dt);
    if (this.action === 'attack' && this.actionTime >= SUN_AT && !this.hasShone) this.shine();
    this.updateEyes(dt);
  }

  private readFace(out: Vector3) {
    this.headMatrix.copy(this.rig.get('cabeca').matrixWorld).multiply(this.headInverse);
    return out.set(...FACE).applyMatrix4(this.headMatrix);
  }

  private updateGlow(dt: number) {
    const time = this.action === 'attack' ? this.actionTime : Infinity;
    const goal = time < SUN_AT ? smoothstep(time, 0.1, SUN_AT) : 0;
    this.glow = damp(this.glow, goal, goal > this.glow ? 18 : 3.2, dt);
    this.uniforms.uGlow.value = this.glow;
    if (this.glow < 0.02) return;
    this.world.lights.shine({
      position: this.readFace(this.facePoint),
      color: '#ffc845',
      intensity: this.glow * 0.6,
    });
  }

  /** Solta o sol. Na batalha ele é da tela, para dar para recolher; aqui só saem as faíscas. */
  private shine() {
    this.hasShone = true;
    this.root.updateMatrixWorld(true);
    const from = this.readFace(new Vector3());
    this.say('shine', {}, from);
    if (!this.world.battle) this.world.projectiles.launch(new GardenSun(this, from));
    for (let i = 0; i < (this.world.calm ? 0 : 10); i++) {
      const angle = (i / 10) * TAU;
      this.world.particles.spark({
        position: from,
        velocity: new Vector3(Math.cos(angle) * 1.5, Math.sin(angle) * 1.5, dice.range(0.2, 0.8)),
        life: dice.range(0.25, 0.45),
        size: dice.range(0.016, 0.032),
        material: SPARKS[i % SPARKS.length],
      });
    }
  }

  private updateEyes(dt: number) {
    const { x, z } = this.position;
    this.world.lean.apply(this.eyeCenter.set(x + 0.05, 0.7, z + 0.15));
    this.eyes.update(dt, {
      action: this.action,
      actionTime: this.actionTime,
      attackFace: sunFace(this.actionTime),
      comfort: this.comfort,
      camera: this.world.camera,
      center: this.eyeCenter,
      follow: this.world.projectiles.latestFrom(this.id)?.object.position,
    });
  }
}

/** Fecha os olhos com força, solta o sol de olhos arregalados e termina sorrindo. */
const sunFace = (time: number): Expression => ({
  shut: time > 0.1 && time < SUN_AT ? 1 : 0,
  surprised: time >= SUN_AT && time < 0.85 ? 0.8 : 0,
});
