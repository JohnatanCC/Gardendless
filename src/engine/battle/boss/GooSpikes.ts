import { ConeGeometry, DynamicDrawUsage, Group, InstancedMesh, Object3D, Vector3 } from 'three';
import { keyframes } from '@/core/math';
import { dice } from '@/core/random';
import type { Frame } from '../../frame';
import { outlineInstances, withSmoothNormals } from '../../render/cartoonMesh';
import { THIN_INK } from '../../render/ink';
import { characterToon } from '../../render/toon';
import type { GardenWorld } from '../../world/GardenWorld';

export const GOO_COLORS = ['#b6e33a', '#86b92a', '#dcf27a'];
const CAPACITY = 220;
const SHAPE = withSmoothNormals(new ConeGeometry(0.5, 1, 7, 1).translate(0, 0.5, 0));
const GOO = characterToon({ color: '#a5da30', emissive: '#22330a' });
/** Meia largura da onda: quase as duas fileiras. */
const HALF = 1.12;
const LANES = 6;

interface Spike {
  /** No chão, antes de deitar para a câmera. */
  x: number;
  z: number;
  tilt: number;
  width: number;
  height: number;
  /** Negativa enquanto espera a vez. */
  age: number;
  life: number;
}

/** As pontas de gosma: a parede que corre no cuspe e o estouro no fim do giro. Sobem de uma vez e murcham. */
export class GooSpikes {
  readonly object = new Group();
  private readonly mesh = new InstancedMesh(SHAPE, GOO, CAPACITY);
  private spikes: Spike[] = [];
  private readonly place = new Object3D();

  constructor(private readonly world: GardenWorld) {
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    const outline = outlineInstances(this.mesh, THIN_INK);
    outline.onBeforeRender = () => (outline.count = this.mesh.count);
    this.object.add(this.mesh, outline);
    this.object.visible = false;
  }

  /** Uma parede que sai de `x` e corre `length` para a esquerda. Tudo em unidades do mundo. */
  wave(x: number, z: number, length: number, speed: number) {
    const gap = this.world.calm ? 0.8 : 0.42;
    for (let along = 0.2; along < length; along += gap) {
      for (let lane = 0; lane < LANES; lane++) {
        const across = ((lane + 0.5) / LANES) * 2 - 1;
        this.add({
          x: x - along - dice.range(-0.14, 0.14),
          z: z + across * HALF + dice.range(-0.08, 0.08),
          tilt: dice.range(0.1, 0.45),
          width: dice.range(0.24, 0.38),
          height: dice.range(0.55, 1.05),
          age: -along / speed,
          life: dice.range(0.5, 0.75),
        });
      }
    }
  }

  /** Um estouro que abre para os lados a partir de um ponto. */
  burst(x: number, z: number) {
    const count = this.world.calm ? 8 : 26;
    for (let i = 0; i < count; i++) {
      const across = dice.range(-1, 1);
      const side = dice.range(-1, 1);
      this.add({
        x: x + side * 1.05,
        z: z + across * HALF,
        tilt: -side * 0.9,
        width: dice.range(0.26, 0.44),
        height: dice.range(0.7, 1.35) * (1 - 0.35 * Math.abs(side)),
        age: -0.1 * Math.abs(side),
        life: dice.range(0.45, 0.75),
      });
    }
  }

  update({ dt }: Frame) {
    this.object.visible = this.spikes.length > 0;
    if (!this.spikes.length) return;
    for (const spike of this.spikes) spike.age += dt;
    this.spikes = this.spikes.filter(({ age, life }) => age < life);
    const { place, mesh } = this;
    const { lean } = this.world;
    let count = 0;
    for (const { x, z, tilt, width, height, age, life } of this.spikes) {
      if (age <= 0) continue;
      const k = age / life;
      lean.apply(place.position.set(x, 0, z));
      place.rotation.set(-lean.angle, 0, tilt, 'XYZ');
      const wide = width * keyframes(k, [0, 0.15, 1], [0.5, 1, 0.7]);
      const tall = height * keyframes(k, [0, 0.2, 0.45, 1], [0.05, 1.1, 0.85, 0.02]);
      place.scale.set(wide, tall, wide);
      place.updateMatrix();
      mesh.setMatrixAt(count++, place.matrix);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Gotas que voam de um ponto do chão. */
  drops(x: number, z: number, count: number) {
    const at = this.world.lean.apply(new Vector3(x, 0.35, z));
    this.world.particles.burst(at, {
      colors: GOO_COLORS,
      count: this.world.calm ? Math.ceil(count / 4) : count,
      speed: 2.2,
      lift: 3,
      size: 0.09,
    });
  }

  dispose() {
    this.mesh.dispose();
  }

  private add(spike: Spike) {
    if (this.spikes.length < CAPACITY) this.spikes.push(spike);
  }
}
