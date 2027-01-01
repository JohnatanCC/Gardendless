import { MathUtils, Vector3, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { damp } from '@/core/math';
import { createEyeUniforms, EyeController, type Expression } from '@/engine/actors/EyeController';
import { PlantActor } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { createNutMaterial, type NutUniforms } from './materials';
import { STOMP_AT } from './measurements';

export interface NozAssets {
  model: GLTF;
  painting: Texture;
  cracks: Texture;
}

const YAW = MathUtils.degToRad(22);
const SHELL = ['#e8a02e', '#cb740b', '#8f4708'];
const DUST = ['#a5684a', '#c08058'];
/** Quanto de vida perdida faz a casca rachar de novo. */
const CRACKS_AT = [1 / 3, 2 / 3];
/** Segundos de cara fechada depois de cada mordida. */
const GRIT = 0.7;

export class NozActor extends PlantActor {
  override readonly crumbs = SHELL;
  private readonly eyes: EyeController;
  private readonly uniforms: NutUniforms;
  private readonly eyeCenter = new Vector3();
  private wear = 0;
  private grit = 0;
  private hasStomped = false;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting, cracks }: NozAssets,
  ) {
    super(world, species, id, {
      model,
      clips: { idle: 'Parada', attack: 'Firme', happy: 'Feliz', hurt: 'Dano', plant: 'Plantar' },
      handledBones: [],
      yaw: YAW,
      faceYaw: 0,
    });
    this.uniforms = { ...createEyeUniforms(), uWear: { value: 0 }, uCracks: { value: cracks } };
    this.eyes = new EyeController(this.uniforms, world.pointer, world.calm);
    const material = createNutMaterial(painting, this.uniforms);
    for (const mesh of this.meshes) {
      mesh.material = material;
      this.outline(mesh);
    }
  }

  /** Aguenta a mordida de cara fechada, e a casca racha a cada terço da vida. */
  override flinch(left: number) {
    super.flinch(left);
    const wear = 1 - left;
    const cracked = CRACKS_AT.some((limit) => this.wear < limit && wear >= limit);
    this.wear = wear;
    this.grit = GRIT;
    if (!cracked) return;
    this.say('crack');
    const { x, z } = this.position;
    this.scatter(this.world.lean.apply(new Vector3(x, 0.6, z)), SHELL, 12);
  }

  protected override onActionStart() {
    this.hasStomped = false;
  }

  protected animate({ dt }: Frame) {
    this.uniforms.uWear.value = damp(this.uniforms.uWear.value, this.wear, 12, dt);
    this.grit = Math.max(0, this.grit - dt);
    if (this.action === 'attack' && this.actionTime >= STOMP_AT && !this.hasStomped) this.stomp();
    this.updateEyes(dt);
  }

  private stomp() {
    this.hasStomped = true;
    this.say('stomp');
    const { x, z } = this.position;
    if (!this.inWater) this.scatter(new Vector3(x, 0.05, z), DUST, 12);
  }

  private scatter(position: Vector3, colors: string[], count: number) {
    this.world.particles.burst(position, {
      colors,
      count: this.world.calm ? 2 : count,
      speed: 1.4,
      lift: 2,
      size: 0.05,
    });
  }

  private updateEyes(dt: number) {
    const { x, z } = this.position;
    this.world.lean.apply(this.eyeCenter.set(x, 0.62, z + 0.25));
    this.eyes.update(dt, {
      action: this.action,
      actionTime: this.actionTime,
      attackFace: braceFace(this.actionTime),
      reaction: this.grit > 0 ? { face: { angry: 0.75 }, look: [0.8, 0.1] } : null,
      // cansada, os olhos dela pesam
      comfort: this.comfort * (1 - 0.7 * this.wear),
      camera: this.world.camera,
      center: this.eyeCenter,
    });
  }
}

/** Fecha os olhos juntando força e encara de cara fechada. */
const braceFace = (time: number): Expression => ({
  shut: time > 0.08 && time < 0.36 ? 1 : 0,
  angry: time >= 0.36 && time < 1.15 ? 0.85 : 0,
});
