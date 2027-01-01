import { Group } from 'three';
import { damp, wrapAngle } from '@/core/math';

/** Base giratória: o que está em cima gira com o arrasto, continua um pouco e para. */
export class Turntable {
  readonly object = new Group();
  /** O que entra aqui continua usando as posições do mundo. */
  private readonly holder = new Group();
  private angle = 0;
  private speed = 0;
  private held = false;
  private returning = false;

  constructor(x: number, z: number) {
    this.object.position.set(x, 0, z);
    this.holder.position.set(-x, 0, -z);
    this.object.add(this.holder);
  }

  put(object: Group) {
    this.holder.add(object);
  }

  grab() {
    this.held = true;
    this.returning = false;
    this.speed = 0;
  }

  /** Gira junto com o dedo. `seconds` é o tempo desde o último movimento. */
  drag(radians: number, seconds: number) {
    this.angle += radians;
    this.speed = damp(this.speed, radians / Math.max(seconds, 0.008), 20, 0.016);
  }

  /** `still`: parou antes de soltar, então não continua girando. */
  release(still = false) {
    this.held = false;
    if (still) this.speed = 0;
  }

  /** Volta para a frente, para o ataque sair na direção certa. */
  face() {
    this.angle = wrapAngle(this.angle);
    this.speed = 0;
    this.returning = true;
  }

  update(dt: number) {
    if (this.returning) this.angle = damp(this.angle, 0, 12, dt);
    else if (!this.held) {
      this.angle += this.speed * dt;
      this.speed = damp(this.speed, 0, 3.2, dt);
    }
    this.object.rotation.y = this.angle;
  }
}
