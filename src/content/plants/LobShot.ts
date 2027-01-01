import { Quaternion, Vector3, type Object3D } from 'three';
import { cellCenter, gridWidth } from '@/domain/grid';
import { SPLASH_COLORS, type PlantActor } from '@/engine/actors/PlantActor';
import type { Projectile } from '@/engine/effects/ProjectileSystem';
import type { Frame } from '@/engine/frame';

/** No jardim, sem zumbis, ele cai tantos quadrados à frente. */
const RANGE = 5;
/** Altura do peito de um zumbi e do balão de quem voa. */
const CHEST = 0.75;
const BALLOON = 1.75;
const GRAVITY = 9;
const SPIN = 9;
const SHADOW = 0.2;

/**
 * O que uma catapulta arremessa, em voo: sobe em arco, girando, e cai no zumbi ou alguns quadrados à
 * frente. Sons usados: `splat` no chão e `plunk` na água.
 */
export class LobShot implements Projectile {
  readonly ownerId: string;
  readonly shadow = SHADOW;
  private readonly origin: Vector3;
  private readonly startTurn: Quaternion;
  private readonly velocity: Vector3;
  private readonly spinAxis: Vector3;
  private readonly flightTime: number;
  private age = 0;

  constructor(
    private readonly owner: PlantActor,
    readonly object: Object3D,
    /** Cores dos pedaços que voam quando ele cai. */
    private readonly pieces: string[],
  ) {
    this.ownerId = owner.id;
    // o voo é calculado em pé e só inclina na hora de mostrar
    const { lean } = owner.world;
    this.origin = lean.undo(object.position.clone());
    this.spinAxis = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(1, 0, 0), -lean.angle);
    this.startTurn = object.quaternion.clone();

    const { grid } = owner.world.map;
    const { pool } = owner.world;
    const aim = owner.world.battle?.rules.aim(owner.id);
    const col = owner.cell.col + RANGE;
    const lawnEnd = gridWidth(grid) / 2 + 1.05;
    const centerOf = (x: number) => cellCenter(grid, { ...owner.cell, col: x }).x;
    const garden = col < grid.cols ? centerOf(col) + 0.12 : lawnEnd;
    const targetX = aim ? centerOf(aim.x) : garden;
    const targetZ = owner.position.z;
    const ground = pool.contains(targetX, targetZ) ? pool.level + 0.1 : 0.2;
    const targetY = aim ? (aim.high ? BALLOON : CHEST) : ground;
    this.flightTime = aim?.seconds ?? 0.62 + 0.075 * (targetX - this.origin.x);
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
    this.owner.world.lean.apply(object.position);
    object.quaternion.setFromAxisAngle(this.spinAxis, age * SPIN).multiply(this.startTurn);
    if (age < this.flightTime) return true;
    this.land();
    return false;
  }

  private land() {
    const { world } = this.owner;
    const { position } = this.object;
    const { x, z } = world.lean.undo(position.clone());
    const wet = world.pool.contains(x, z);
    this.owner.say(wet ? 'plunk' : 'splat', {}, position);
    if (wet) {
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
      colors: this.pieces,
      count: world.calm ? 6 : 20,
      speed: 2.1,
      lift: 3.1,
      size: 0.075,
    });
  }
}
