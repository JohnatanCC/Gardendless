/** Segundos até o tremor quase parar. */
const LENGTH = 0.45;
const SPEED = { x: 71, y: 93 };

/** O tremor da tela quando algo pesado bate no chão. A câmera soma `offset` ao lugar dela. */
export class Quake {
  readonly offset = { x: 0, y: 0 };
  private readonly calm: boolean;
  private strength = 0;
  private age = 0;

  constructor({ calm = false } = {}) {
    this.calm = calm;
  }

  /** `strength` é o maior desvio, em unidades do mundo. */
  kick(strength: number) {
    if (this.calm || strength < this.left) return;
    this.strength = strength;
    this.age = 0;
  }

  update(dt: number) {
    this.age += dt;
    const { left, age, offset } = this;
    offset.x = left * Math.sin(age * SPEED.x);
    offset.y = left * Math.cos(age * SPEED.y);
  }

  private get left() {
    return this.strength * Math.max(0, 1 - this.age / LENGTH) ** 2;
  }
}
