import type { Death } from './deaths';
import type { PoleBody } from './vaultPose';

type Point = readonly [number, number, number];

/** Uma peça que se solta: onde fica o meio dela, a partir do osso, e a que altura ela para no chão. */
interface LooseMeasures {
  center: Point;
  rest: number;
}

/** Medidas de um corpo de zumbi. São elas que deixam corpos diferentes usarem os mesmos movimentos. */
export interface ZombieBody {
  /** Tamanho em relação ao do modelo. As outras medidas são as do modelo. */
  size?: number;
  /** Quanto ele vira para a câmera, em radianos. Zero é de frente para ela. */
  yaw: number;
  /** Do quadril ao tornozelo. */
  leg: number;
  /** Quanto a coxa vai para cada lado no passo, em radianos. */
  stride: number;
  /** Balanço do corpo e dos braços ao andar. */
  sway: number;
  /** Tranco de cada golpe que ele leva. */
  recoil: number;
  /** Quanto os braços se levantam e o queixo fecha quando ele come. */
  grab: number;
  chew: number;
  /** Quanto o corpo desce para ficar de joelhos e a que altura fica deitado. */
  kneel: number;
  lying: number;
  /** Raio da sombra no chão. */
  shadow: number;
  deaths: readonly Death[];
  /** O que cai: o braço com metade da vida, a cabeça na morte. Sem isto, ele cai inteiro. */
  loose?: { head: LooseMeasures; arm: LooseMeasures };
  /**
   * Altura dos pés enquanto está pendurado no balão, onde o balão estoura e quanto o tronco se endireita depois que
   * ele cai, em radianos.
   */
  flight?: { height: number; balloon: Point; radius: number; upright: number };
  /** A vara de quem corre e salta. */
  pole?: PoleBody;
  /** Onde a mão direita segura a bandeira, a partir do osso dela. */
  grip?: Point;
  /** Onde fica o meio da porta, a partir do osso do tronco. */
  door?: Point;
  /** Onde ficam os pés de quem ele leva nas costas, a partir do osso do tronco, e a palma que o pega, da mão direita. */
  back?: { seat: Point; palm: Point };
  /** Chapéu e auréola, a partir do osso da cabeça. */
  hat: { position: Point; scale: number };
  halo: Point;
}
