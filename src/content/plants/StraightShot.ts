import { Group, type Object3D, type Vector3 } from 'three';
import { lerp, smoothstep } from '@/core/math';
import { gridWidth } from '@/domain/grid';
import type { PlantActor } from '@/engine/actors/PlantActor';
import { hopOver } from '@/engine/effects/hopOver';
import type { Projectile } from '@/engine/effects/ProjectileSystem';
import type { Frame } from '@/engine/frame';

const FLIGHT_HEIGHT = 0.5;

/** O que muda de um tiro reto para o outro. */
export interface ShotLook {
  parts: Object3D[];
  size: number;
  /** Quadrados por segundo. As regras da batalha usam a mesma. */
  speed: number;
  /** Quanto sai esticado da boca. */
  stretch: number;
  /** Cores do que voa quando ele acerta. */
  colors: string[];
  /** Voa no alto, por cima das amigas, em vez de rente ao gramado. */
  height?: number;
}

/** Tiro que corre reto pela fileira, pula as amigas e some no zumbi que o segura. */
export class StraightShot implements Projectile {
  readonly ownerId: string;
  readonly object = new Group();
  readonly shadow: number;
  private readonly origin: Vector3;
  private readonly end: number;
  private readonly speed: number;
  private hasHit = false;
  private age = 0;
  private touchedWater = false;

  constructor(
    private readonly owner: PlantActor,
    from: Vector3,
    private readonly look: ShotLook,
  ) {
    const { world } = owner;
    this.ownerId = owner.id;
    this.shadow = look.size * 1.2;
    this.object.add(...look.parts);
    this.object.position.copy(from);
    this.object.rotation.x = -world.lean.angle;
    this.origin = world.lean.undo(from.clone());
    this.speed = look.speed * world.map.grid.tile;
    this.end = gridWidth(world.map.grid) / 2 + 1.15;
  }

  update({ dt }: Frame) {
    this.age += dt;
    const { object, origin, owner, age, look } = this;
    const { size } = look;
    const { world } = owner;
    const settle = smoothstep(age, 0, 0.3);
    const x = origin.x + this.speed * age;
    const z = lerp(origin.z, owner.position.z, settle);
    const { height } = look;
    const hop = height === undefined ? hopOver(owner, x) : 0;
    object.position.set(x, lerp(origin.y, height ?? FLIGHT_HEIGHT, settle) + hop, z);
    world.lean.apply(object.position);
    // sai esticado da boca e volta à forma normal
    const stretch = look.stretch * Math.exp(-age * 9);
    object.scale.set(size * (1 + stretch), size * (1 - stretch / 2), size * (1 - stretch / 2));

    if (!this.touchedWater && world.pool.contains(x, z)) {
      this.touchedWater = true;
      world.pool.ripple(x, z, 1.1);
    }
    if (x < this.end && !this.hasHit) return true;
    this.splat();
    return false;
  }

  strike() {
    this.hasHit = true;
  }

  pierce() {
    this.splat();
  }

  private splat() {
    const { world } = this.owner;
    this.owner.say('hit', {}, this.object.position);
    world.particles.burst(this.object.position, {
      colors: this.look.colors,
      count: world.calm ? 2 : 9,
      speed: 1.2,
      lift: 1.7,
      size: 0.042,
    });
  }
}
