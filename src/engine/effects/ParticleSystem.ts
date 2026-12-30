import {
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { TAU } from '@/core/math';
import { dice } from '@/core/random';
import type { Frame } from '../frame';
import { bare, outlineInstances, rounded, withSmoothNormals } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { toon } from '../render/toon';

const GROUND = 0.03;
const GRAVITY = 9;
/** Máximo de partículas vivas por material. Acima disso, as novas não aparecem. */
const BATCH_SIZE = 256;

const matrix = new Matrix4();

const crumb = withSmoothNormals(rounded(bare(new IcosahedronGeometry(1, 2))));
const VAPOR = new MeshBasicMaterial({ color: '#f7fdf9' });

/** O que as partículas precisam saber da água. */
interface WaterSurface {
  readonly level: number;
  contains(x: number, z: number): boolean;
  ripple(x: number, z: number, strength?: number): void;
}

/** Todas as partículas de um material, em uma chamada de desenho (duas, com contorno). */
class Batch {
  readonly object = new Group();
  private readonly meshes: InstancedMesh[];
  private count = 0;

  constructor(material: Material, outlined: boolean) {
    const mesh = new InstancedMesh(crumb, material, BATCH_SIZE);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    this.meshes = outlined ? [mesh, outlineInstances(mesh, THIN_INK)] : [mesh];
    this.object.add(...this.meshes);
    this.finish();
  }

  begin() {
    this.count = 0;
  }

  put({ x, y, z }: Vector3, scale: number) {
    if (this.count >= BATCH_SIZE) return;
    matrix.makeScale(scale, scale, scale).setPosition(x, y, z);
    this.meshes[0].setMatrixAt(this.count++, matrix);
  }

  finish() {
    for (const mesh of this.meshes) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
    }
    this.meshes[0].instanceMatrix.needsUpdate = true;
  }
}

interface Particle {
  batch: Batch;
  position: Vector3;
  scale: number;
  velocity: Vector3;
  age: number;
  life: number;
  size: number;
  /** Pedacinhos caem; faíscas e vapor flutuam e freiam. */
  falls: boolean;
  /** Faísca puxada para um objeto (a bola de sol sendo carregada). */
  attractor?: Object3D;
}

interface BurstOptions {
  colors: readonly string[];
  count: number;
  speed: number;
  lift: number;
  size: number;
}

interface SparkOptions {
  position: Vector3;
  velocity?: Vector3;
  life: number;
  size: number;
  material: Material;
  attractor?: Object3D;
}

export class ParticleSystem {
  readonly object = new Group();
  private particles: Particle[] = [];
  private readonly solids = new Map<string, Material>();
  private readonly batches = new Map<Material, Batch>();

  constructor(private readonly water: WaterSurface) {}

  /** Pedacinhos sólidos que voam e caem: terra, folhas, respingos. */
  burst(position: Vector3, { colors, count, speed, lift, size }: BurstOptions) {
    for (let i = 0; i < count; i++) {
      const angle = dice.range(0, TAU);
      const push = dice.range(0.4, 1) * speed;
      this.add({
        batch: this.batch(this.solid(colors[i % colors.length]), true),
        velocity: new Vector3(
          Math.cos(angle) * push,
          dice.range(0.5, 1) * lift,
          Math.sin(angle) * push,
        ),
        life: dice.range(0.5, 0.85),
        size: dice.range(0.6, 1) * size,
        falls: true,
        position,
      });
    }
  }

  /** Pontinho de luz, sem contorno e sem peso. */
  spark({ position, velocity, life, size, material, attractor }: SparkOptions) {
    this.add({
      batch: this.batch(material, false),
      velocity: velocity ?? new Vector3(),
      life,
      size,
      falls: false,
      attractor,
      position,
    });
  }

  /** Bolinha de vapor. */
  puff(position: Vector3, velocity: Vector3, life: number, size: number) {
    this.add({ batch: this.batch(VAPOR, true), velocity, life, size, falls: false, position });
  }

  update({ dt }: Frame) {
    this.batches.forEach((batch) => batch.begin());
    this.particles = this.particles.filter((particle) => {
      particle.age += dt;
      if (particle.falls) this.fall(particle, dt);
      else this.drift(particle, dt);
      const alive = particle.age < particle.life;
      if (alive) particle.batch.put(particle.position, particle.scale);
      return alive;
    });
    this.batches.forEach((batch) => batch.finish());
  }

  private add(particle: Omit<Particle, 'age' | 'scale'>) {
    const position = particle.position.clone();
    this.particles.push({ ...particle, position, scale: particle.size, age: 0 });
  }

  private fall(particle: Particle, dt: number) {
    const { position, velocity } = particle;
    velocity.y -= GRAVITY * dt;
    position.addScaledVector(velocity, dt);
    const { x, y, z } = position;
    const wet = this.water.contains(x, z);
    const floor = wet ? this.water.level : GROUND;
    if (y < floor) {
      position.y = floor;
      velocity.set(0, 0, 0);
      if (wet) {
        particle.age = particle.life;
        if (dice.next() < 0.3) this.water.ripple(x, z, 0.35);
      }
    }
    particle.scale = Math.max(1e-4, particle.size * (1 - (particle.age / particle.life) ** 3));
  }

  private drift(particle: Particle, dt: number) {
    const { position, velocity, attractor, size } = particle;
    const k = particle.age / particle.life;
    if (attractor?.visible) {
      position.lerp(attractor.position, 1 - Math.exp(-(5 + 16 * k) * dt));
      particle.scale = Math.max(1e-4, size * (1 - k * 0.55));
      return;
    }
    velocity.multiplyScalar(Math.exp(-2.6 * dt));
    position.addScaledVector(velocity, dt);
    particle.scale = Math.max(1e-4, size * (1 - k));
  }

  private batch(material: Material, outlined: boolean) {
    let batch = this.batches.get(material);
    if (!batch) {
      this.batches.set(material, (batch = new Batch(material, outlined)));
      this.object.add(batch.object);
    }
    return batch;
  }

  private solid(color: string) {
    let material = this.solids.get(color);
    if (!material) this.solids.set(color, (material = toon({ color })));
    return material;
  }
}
