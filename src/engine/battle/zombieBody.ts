import type { Death } from './deaths';

type Point = readonly [number, number, number];

/** Uma peça que se solta: onde fica o meio dela, a partir do osso, e a que altura ela para no chão. */
interface LooseMeasures {
  center: Point;
  rest: number;
}

/** Medidas de um corpo de zumbi. São elas que deixam corpos diferentes usarem os mesmos movimentos. */
export interface ZombieBody {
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
  /** Altura dos pés enquanto está pendurado no balão, e onde o balão estoura. */
  flight?: { height: number; balloon: Point; radius: number };
  /** A vara de quem salta: o meio dela, a partir do osso, e a altura do salto. */
  pole?: { center: Point; height: number };
  /** Onde a mão direita segura a bandeira, a partir do osso dela. */
  grip?: Point;
  /** Onde fica o meio da porta, a partir do osso do tronco. */
  door?: Point;
  /** Chapéu e auréola, a partir do osso da cabeça. */
  hat: { position: Point; scale: number };
  halo: Point;
}
