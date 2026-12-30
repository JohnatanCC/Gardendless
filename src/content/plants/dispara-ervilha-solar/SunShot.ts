import { Vector3 } from 'three';
import { lerp, smoothstep, TAU } from '@/core/math';
import { dice } from '@/core/random';
import { gridWidth } from '@/domain/grid';
import type { Projectile } from '@/engine/effects/ProjectileSystem';
import type { Frame } from '@/engine/frame';
import type { SolarActor } from './SolarActor';
import { SHOT_SPEED } from './measurements';
import { SPARKS, SunBall } from './sunBall';

const FLIGHT_HEIGHT = 0.56;
const SIZE = 0.135;
/** Quanto sobe para passar por cima de uma amiga. */
const HOP_HEIGHT = 0.8;

/** O tiro: bola de sol que corre reta pela fileira, pula as amigas e estoura no fim. */
export class SunShot implements Projectile {
  readonly ownerId: string;
  readonly object;
  private readonly ball: SunBall;
  private readonly origin: Vector3;
  private readonly end: number;
  private readonly speed: number;
  private hasHit = false;
  private age = 0;
  private nextSpark = 0;
  private touchedWater = false;

  constructor(
    private readonly owner: SolarActor,
    from: Vector3,
  ) {
    this.ownerId = owner.id;
    this.ball = new SunBall(owner.world.time);
    this.object = this.ball.object;
    this.origin = from.clone();
    this.object.position.copy(from);
    this.speed = SHOT_SPEED * owner.world.map.grid.tile;
    this.end = gridWidth(owner.world.map.grid) / 2 + 1.15;
  }

  update({ dt, time }: Frame) {
    this.age += dt;
    const { object, origin, owner, age } = this;
    const { world } = owner;
    const settle = smoothstep(age, 0, 0.35);
    const x = origin.x + this.speed * age;
    object.position.set(
      x,
      lerp(origin.y, FLIGHT_HEIGHT, settle) + Math.sin(age * 17) * 0.008 + this.hopAt(x),
      lerp(origin.z, owner.position.z, Math.min(1, age / 0.35)),
    );
    object.scale.setScalar(SIZE * (1 + 0.06 * Math.sin(time * 30)));
    this.ball.spinRays(time * 6);
    this.leaveTrail(dt);

    if (!this.touchedWater && world.pool.contains(x, object.position.z)) {
      this.touchedWater = true;
      world.pool.ripple(x, object.position.z, 1.1);
    }
    if (x < this.end && !this.hasHit) return true;
    this.explode();
    return false;
  }

  strike() {
    this.hasHit = true;
  }

  private hopAt(x: number) {
    const { owner } = this;
    let hop = 0;
    for (const friend of owner.world.readyActors) {
      const isAhead = friend.position.x > owner.position.x && friend.cell.row === owner.cell.row;
      if (friend === owner || !isAhead) continue;
      hop = Math.max(hop, Math.exp(-(((x - friend.position.x) / 0.72) ** 4)) * HOP_HEIGHT);
    }
    return hop;
  }

  private leaveTrail(dt: number) {
    const { world } = this.owner;
    this.nextSpark -= dt;
    if (this.nextSpark > 0 || world.calm) return;
    this.nextSpark = 0.016;
    const shake = () => dice.range(-0.06, 0.06);
    world.particles.spark({
      position: this.object.position
        .clone()
        .add(new Vector3(dice.range(-0.06, 0), shake(), shake())),
      velocity: new Vector3(
        dice.range(-0.5, 0.3),
        dice.range(-0.12, 0.25),
        dice.range(-0.15, 0.15),
      ),
      life: dice.range(0.24, 0.46),
      size: dice.range(0.034, 0.085),
      material: dice.pick(SPARKS),
    });
  }

  private explode() {
    const { world } = this.owner;
    this.owner.say('burst', {}, this.object.position);
    const count = world.calm ? 6 : 30;
    for (let i = 0; i < count; i++) {
      const angle = dice.range(0, TAU);
      const up = dice.range(-1, 1);
      const flat = Math.sqrt(1 - up * up);
      world.particles.spark({
        position: this.object.position,
        velocity: new Vector3(Math.cos(angle) * flat, up, Math.sin(angle) * flat).multiplyScalar(
          dice.range(0.8, 3),
        ),
        life: dice.range(0.3, 0.6),
        size: dice.range(0.03, 0.075),
        material: SPARKS[i % SPARKS.length],
      });
    }
  }
}
