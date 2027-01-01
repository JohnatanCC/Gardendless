import { Vector3 } from 'three';
import { lerp, smoothstep, TAU } from '@/core/math';
import { dice } from '@/core/random';
import type { PlantActor } from '@/engine/actors/PlantActor';
import type { Projectile } from '@/engine/effects/ProjectileSystem';
import type { Frame } from '@/engine/frame';
import { SPARKS, SunBall } from '@/engine/effects/sunBall';

const SIZE = 0.15;
const HOP_TIME = 0.75;
const LIFE = 2.6;
const REST_HEIGHT = 0.22;

/** O sol que ela dá no jardim: pula para a grama, fica brilhando e se desfaz em faíscas. */
export class GardenSun implements Projectile {
  readonly ownerId: string;
  readonly object;
  private readonly ball: SunBall;
  private readonly end: Vector3;
  private age = 0;

  constructor(
    private readonly owner: PlantActor,
    private readonly from: Vector3,
  ) {
    this.ownerId = owner.id;
    this.ball = new SunBall(owner.world.time);
    this.object = this.ball.object;
    this.object.position.copy(from);
    const { x, z } = owner.position;
    this.end = new Vector3(x + dice.range(0.42, 0.56), REST_HEIGHT, z + 0.5);
  }

  update({ dt, time }: Frame) {
    this.age += dt;
    const { object, from, end, age } = this;
    const k = Math.min(1, age / HOP_TIME);
    object.position.lerpVectors(from, end, k);
    object.position.y = lerp(from.y, end.y, k) + Math.sin(k * Math.PI) * 0.5;
    if (k === 1) object.position.y += 0.03 * Math.sin((age - HOP_TIME) * 4);
    const grown = lerp(0.45, 1, smoothstep(age, 0, 0.3)) * (1 - smoothstep(age, LIFE - 0.2, LIFE));
    object.scale.setScalar(Math.max(0.004, SIZE * grown * (1 + 0.05 * Math.sin(time * 9))));
    this.ball.spinRays(time * 1.4);
    this.owner.world.lights.shine({
      position: object.position,
      color: '#ffc845',
      intensity: grown,
    });
    if (age < LIFE) return true;
    this.sparkle();
    return false;
  }

  private sparkle() {
    const { world } = this.owner;
    for (let i = 0; i < (world.calm ? 0 : 12); i++) {
      const angle = (i / 12) * TAU;
      world.particles.spark({
        position: this.object.position,
        velocity: new Vector3(Math.cos(angle), dice.range(0.4, 1.4), Math.sin(angle)),
        life: dice.range(0.3, 0.5),
        size: dice.range(0.016, 0.03),
        material: SPARKS[i % SPARKS.length],
      });
    }
  }
}
