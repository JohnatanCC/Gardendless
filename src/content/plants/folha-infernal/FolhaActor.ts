import { MathUtils, Vector3, type Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { damp, smoothstep } from '@/core/math';
import { dice } from '@/core/random';
import type { PlantAction } from '@/domain/types';
import { createEyeUniforms, EyeController, type Expression } from '@/engine/actors/EyeController';
import { PlantActor } from '@/engine/actors/PlantActor';
import type { PlantSpecies } from '@/engine/actors/species';
import type { Frame } from '@/engine/frame';
import type { GardenWorld } from '@/engine/world/GardenWorld';
import { EMBERS } from './fire';
import { FirePath } from './FirePath';
import { FireTornado } from './FireTornado';
import { createEmberMaterial, type EmberUniforms } from './materials';
import { CLOSE_AT, FIRE_AT, OPEN_AT } from './measurements';

export interface FolhaAssets {
  model: GLTF;
  painting: Texture;
}

const YAW = MathUtils.degToRad(24);
const SIZE = 1.1;
/** O tornado começa a correr um pouco à frente do centro dela, em quadrados, como qualquer tiro. */
const MUZZLE = 0.45;
const LIGHT = '#ff8a2a';
const FURY: Expression = { angry: 1 };

/** Folhas em brasa, fechadas como um botão. Para atacar, abre todas, junta um tornado de fogo no meio e o lança. */
export class FolhaActor extends PlantActor {
  override readonly crumbs = ['#e8330c', '#ff7a14', '#8f130b'];
  private readonly eyes: EyeController;
  private readonly uniforms: EmberUniforms = { ...createEyeUniforms(), uHeat: { value: 0 } };
  private readonly eyeCenter = new Vector3();
  private tornado: FireTornado | null = null;
  private hasFired = false;
  private nextEmber = 0;

  constructor(
    world: GardenWorld,
    species: PlantSpecies,
    id: string,
    { model, painting }: FolhaAssets,
  ) {
    super(world, species, id, {
      model,
      clips: { idle: 'Parada', attack: 'Atacar', happy: 'Feliz', hurt: 'Dano', plant: 'Plantar' },
      handledBones: ['corpo'],
      yaw: YAW,
      faceYaw: 0,
      scale: SIZE,
    });
    this.eyes = new EyeController(this.uniforms, world.pointer, world.calm);
    const material = createEmberMaterial(painting, this.uniforms);
    for (const mesh of this.meshes) {
      mesh.material = material;
      this.outline(mesh);
    }
  }

  protected override onActionStart(action: PlantAction) {
    this.hasFired = false;
    // o que já saiu continua; o que ainda estava entre as folhas se apaga
    this.tornado?.cancel();
    this.tornado = null;
    if (action === 'attack') this.sayTied('open');
  }

  protected animate({ dt }: Frame) {
    const time = this.action === 'attack' ? this.actionTime : 0;
    if (time >= OPEN_AT && !this.hasFired && !this.tornado) this.gather();
    if (time >= FIRE_AT && !this.hasFired) this.fire();
    this.burn(dt, time);
    this.eyeCenter.copy(this.above(0.25, 0.4));
    this.eyes.update(dt, {
      action: this.action,
      actionTime: this.actionTime,
      attackFace: FURY,
      comfort: this.comfort,
      camera: this.world.camera,
      center: this.eyeCenter,
    });
  }

  /** O fogo começa a rodar entre as folhas abertas. */
  private gather() {
    this.tornado = new FireTornado(this, new Vector3(this.position.x, 0.34, this.position.z));
    this.world.projectiles.launch(this.tornado);
  }

  private fire() {
    this.hasFired = true;
    this.releaseSound();
    const { world, tornado } = this;
    const x = this.position.x + MUZZLE * world.map.grid.tile;
    tornado?.release(x);
    this.tornado = null;
    world.projectiles.launch(new FirePath(this, x));
    this.say('tornado');
    this.say('burn');
    world.quake.kick(0.03);
  }

  /** O miolo ferve enquanto ela está aberta e solta faíscas. Fechada, só brilha de leve. */
  private burn(dt: number, time: number) {
    const { world } = this;
    const isOpen = time > OPEN_AT - 0.1 && time < CLOSE_AT;
    const wanted = isOpen ? 0.35 + 0.65 * smoothstep(time, OPEN_AT, FIRE_AT) : 0;
    const { uHeat } = this.uniforms;
    uHeat.value = damp(uHeat.value, this.hasFired ? wanted * 0.4 : wanted, 12, dt);
    world.lights.shine({
      position: this.above(0.7, 0.3),
      color: LIGHT,
      intensity: 2.6 * uHeat.value,
    });
    this.nextEmber -= dt;
    if (this.nextEmber > 0) return;
    this.nextEmber = (isOpen ? 0.03 : 0.5) * (world.calm ? 4 : 1);
    world.particles.spark({
      position: this.above(isOpen ? 0.45 : 0.85).add(
        new Vector3(dice.range(-0.25, 0.25), 0, dice.range(-0.1, 0.1)),
      ),
      velocity: new Vector3(dice.range(-0.3, 0.3), dice.range(0.5, isOpen ? 2.2 : 0.9), 0),
      life: dice.range(0.4, 0.8),
      size: dice.range(0.02, isOpen ? 0.07 : 0.04),
      material: dice.pick(EMBERS),
    });
  }

  private above(height: number, ahead = 0) {
    const { x, z } = this.position;
    return this.world.lean.apply(new Vector3(x + ahead * 0.4, height, z + ahead));
  }
}
