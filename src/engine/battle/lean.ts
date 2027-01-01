import { MathUtils, type Vector3 } from 'three';

/** Inclinação da câmera da batalha para baixo, em graus. */
export const BATTLE_PITCH = 75;

/**
 * O truque da batalha: o chão é visto de cima, mas quem está nele é visto quase de frente, como em
 * um desenho. Para isso, tudo que fica em pé deita um pouco para trás, girando pela base.
 *
 * Assim a parte de trás entraria no chão. Então tudo também flutua um pouco na direção da câmera,
 * que não percebe a diferença.
 */
export class Lean {
  private readonly sin: number;
  private readonly cos: number;
  private readonly liftY: number;
  private readonly liftZ: number;

  /** `angle` em radianos; `lift` é quanto flutua, em unidades do mundo. */
  constructor(
    readonly angle: number,
    lift: number,
  ) {
    this.sin = Math.sin(angle);
    this.cos = Math.cos(angle);
    this.liftY = lift * Math.sin(MathUtils.degToRad(BATTLE_PITCH));
    this.liftZ = lift * Math.cos(MathUtils.degToRad(BATTLE_PITCH));
  }

  /** De "tal altura acima daquele ponto do chão" para o lugar em que isso aparece no mundo. */
  apply(point: Vector3) {
    const height = point.y;
    point.y = height * this.cos + this.liftY;
    point.z += this.liftZ - height * this.sin;
    return point;
  }

  /** O contrário: descobre a altura e o ponto do chão. */
  undo(point: Vector3) {
    const height = (point.y - this.liftY) / this.cos;
    point.y = height;
    point.z += height * this.sin - this.liftZ;
    return point;
  }
}

export const BATTLE_LEAN = new Lean(MathUtils.degToRad(60), 0.42);
/** No jardim a câmera gira, então tudo fica em pé de verdade. */
export const NO_LEAN = new Lean(0, 0);
