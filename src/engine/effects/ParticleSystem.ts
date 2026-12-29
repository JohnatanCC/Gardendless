import {
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { TAU } from '@/core/math';
import { dice } from '@/core/random';
import type { Frame } from '../frame';
import { bare, rounded, withSmoothNormals } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { toon } from '../render/toon';

const GROUND = 0.03;
const GRAVITY = 9;

const crumb = withSmoothNormals(rounded(bare(new IcosahedronGeometry(1, 2))));
const VAPOR = new MeshBasicMaterial({ color: '#f7fdf9' });

/** O que as partículas precisam saber da água. */
interface WaterSurface {
  readonly level: number;
  contains(x: number, z: number): boolean;
  ripple(x: number, z: number, strength?: number): void;
}

interface Particle {
  object: Object3D;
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

  constructor(private readonly water: WaterSurface) {}

  /** Pedacinhos sólidos que voam e caem: terra, folhas, respingos. */
  burst(position: Vector3, { colors, count, speed, lift, size }: BurstOptions) {
    for (let i = 0; i < count; i++) {
      const angle = dice.range(0, TAU);
      const push = dice.range(0.4, 1) * speed;
      this.add({
        object: this.outlined(this.solid(colors[i % colors.length])),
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
      object: new Mesh(crumb, material),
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
    this.add({ object: this.outlined(VAPOR), velocity, life, size, falls: false, position });
  }

  update({ dt }: Frame) {
    this.particles = this.particles.filter((particle) => {
      particle.age += dt;
      if (particle.falls) this.fall(particle, dt);
      else this.drift(particle, dt);
      const alive = particle.age < particle.life;
      if (!alive) this.object.remove(particle.object);
      return alive;
    });
  }

  private add({ position, ...particle }: Omit<Particle, 'age'> & { position: Vector3 }) {
    particle.object.position.copy(position);
    particle.object.scale.setScalar(particle.size);
    this.object.add(particle.object);
    this.particles.push({ ...particle, age: 0 });
  }

  private fall(particle: Particle, dt: number) {
    const { object, velocity } = particle;
    velocity.y -= GRAVITY * dt;
    object.position.addScaledVector(velocity, dt);
    const { x, y, z } = object.position;
    const wet = this.water.contains(x, z);
    const floor = wet ? this.water.level : GROUND;
    if (y < floor) {
      object.position.y = floor;
      velocity.set(0, 0, 0);
      if (wet) {
        particle.age = particle.life;
        if (dice.next() < 0.3) this.water.ripple(x, z, 0.35);
      }
    }
    object.scale.setScalar(
      Math.max(1e-4, particle.size * (1 - (particle.age / particle.life) ** 3)),
    );
  }

  private drift(particle: Particle, dt: number) {
    const { object, velocity, attractor, size } = particle;
    const k = particle.age / particle.life;
    if (attractor?.visible) {
      object.position.lerp(attractor.position, 1 - Math.exp(-(5 + 16 * k) * dt));
      object.scale.setScalar(Math.max(1e-4, size * (1 - k * 0.55)));
      return;
    }
    velocity.multiplyScalar(Math.exp(-2.6 * dt));
    object.position.addScaledVector(velocity, dt);
    object.scale.setScalar(Math.max(1e-4, size * (1 - k)));
  }

  private outlined(material: Material) {
    return new Group().add(new Mesh(crumb, material), new Mesh(crumb, THIN_INK));
  }

  private solid(color: string) {
    let material = this.solids.get(color);
    if (!material) this.solids.set(color, (material = toon({ color })));
    return material;
  }
}
