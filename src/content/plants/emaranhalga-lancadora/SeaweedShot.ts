import { Quaternion, Vector3, type Object3D } from 'three';
import { cellCenter, gridWidth } from '@/domain/grid';
import { SPLASH_COLORS } from '@/engine/actors/PlantActor';
import type { Projectile } from '@/engine/effects/ProjectileSystem';
import type { Frame } from '@/engine/frame';
import type { EmaranhalgaActor } from './EmaranhalgaActor';

const RANGE = 5;
const GRAVITY = 9;
const SPIN = 9;
const SEAWEED_COLORS = ['#19c79a', '#0fae8e', '#7bd84a', '#0b7f78'];
const spinAxis = new Vector3(0, 0, -1);

/** A alga em voo: sobe em arco, girando, e cai alguns quadrados à frente. */
export class SeaweedShot implements Projectile {
  readonly ownerId: string;
  private readonly origin: Vector3;
  private readonly startTurn: Quaternion;
  private readonly velocity: Vector3;
  private readonly flightTime: number;
  private age = 0;

  constructor(
    private readonly owner: EmaranhalgaActor,
    readonly object: Object3D,
  ) {
    this.ownerId = owner.id;
    this.origin = object.position.clone();
    this.startTurn = object.quaternion.clone();

    const { grid } = owner.world.map;
    const { pool } = owner.world;
    const col = owner.cell.col + RANGE;
    const targetX =
      col < grid.cols
        ? cellCenter(grid, { ...owner.cell, col }).x + 0.12
        : gridWidth(grid) / 2 + 1.05;
    const targetZ = owner.position.z;
    const targetY = pool.contains(targetX, targetZ) ? pool.level + 0.1 : 0.2;
    this.flightTime = 0.62 + 0.075 * (targetX - this.origin.x);
    this.velocity = new Vector3(
      (targetX - this.origin.x) / this.flightTime,
      (targetY - this.origin.y) / this.flightTime + (GRAVITY / 2) * this.flightTime,
      (targetZ - this.origin.z) / this.flightTime,
    );
  }

  update({ dt }: Frame) {
    this.age += dt;
    const { object, origin, velocity, age } = this;
    object.position.copy(origin).addScaledVector(velocity, age);
    object.position.y -= (GRAVITY / 2) * age * age;
    object.quaternion.setFromAxisAngle(spinAxis, age * SPIN).multiply(this.startTurn);
    if (age < this.flightTime) return true;
    this.land();
    return false;
  }

  private land() {
    const { world } = this.owner;
    const { position } = this.object;
    const wet = world.pool.contains(position.x, position.z);
    this.owner.say(wet ? 'plunk' : 'splat', {}, position);
    if (wet) {
      const { x, z } = position;
      world.pool.ripple(x, z, 1.5);
      world.scheduler.after(0.17, () => world.pool.ripple(x, z, 1.05));
      world.particles.burst(position, {
        colors: SPLASH_COLORS,
        count: world.calm ? 6 : 22,
        speed: 1.25,
        lift: 4.1,
        size: 0.06,
      });
    }
    world.particles.burst(position, {
      colors: SEAWEED_COLORS,
      count: world.calm ? 6 : 20,
      speed: 2.1,
      lift: 3.1,
      size: 0.075,
    });
  }
}
