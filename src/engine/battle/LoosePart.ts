import { Group, Vector3, type Object3D } from 'three';
import { smoothstep } from '@/core/math';

const GRAVITY = 7.5;
const FADE = 0.4;

export interface Toss {
  /** Do osso até o meio da peça, em volta de onde ela gira. */
  center: Vector3;
  velocity: Vector3;
  /** Giro em cada eixo, em radianos por segundo. */
  spin: Vector3;
  /** Altura do meio da peça quando ela está no chão. */
  rest: number;
  /** Segundos até sumir. */
  life: number;
}

/** Um pedaço que se soltou do zumbi: voa, quica, rola e some. */
export class LoosePart {
  private readonly carrier = new Group();
  private readonly velocity: Vector3;
  private readonly spin: Vector3;
  private age = 0;

  /** Tira o osso do corpo sem mudar o lugar em que ele está na tela. */
  constructor(
    bone: Object3D,
    ground: Object3D,
    private readonly toss: Toss,
  ) {
    bone.updateWorldMatrix(true, false);
    this.carrier.position.copy(bone.localToWorld(toss.center.clone()));
    ground.worldToLocal(this.carrier.position);
    ground.add(this.carrier);
    this.carrier.updateWorldMatrix(true, false);
    this.carrier.attach(bone);
    this.velocity = toss.velocity.clone();
    this.spin = toss.spin.clone();
  }

  /** Devolve `false` quando já sumiu. */
  update(dt: number) {
    this.age += dt;
    const { carrier, velocity, spin, toss } = this;
    velocity.y -= GRAVITY * dt;
    carrier.position.addScaledVector(velocity, dt);
    carrier.rotation.x += spin.x * dt;
    carrier.rotation.y += spin.y * dt;
    carrier.rotation.z += spin.z * dt;
    if (carrier.position.y < toss.rest) {
      carrier.position.y = toss.rest;
      velocity.y = velocity.y < -0.9 ? -velocity.y * 0.38 : 0;
      const drag = velocity.y > 0 ? 0.6 : Math.exp(-5 * dt);
      velocity.x *= drag;
      velocity.z *= drag;
      spin.multiplyScalar(drag);
    }
    const gone = smoothstep(this.age, toss.life - FADE, toss.life);
    carrier.scale.setScalar(Math.max(0.001, 1 - gone));
    if (gone < 1) return true;
    this.dispose();
    return false;
  }

  dispose() {
    this.carrier.removeFromParent();
  }
}
