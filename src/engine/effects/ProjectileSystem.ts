import { Group, type Object3D } from 'three';
import type { Frame } from '../frame';

/** Algo arremessado. Cada planta define o voo e o impacto do seu. */
export interface Projectile {
  readonly object: Object3D;
  /** Id da planta que lançou. */
  readonly ownerId: string;
  /** Avança o voo. Devolve `false` quando acertar, para sair de cena. */
  update(frame: Frame): boolean;
  /** Na batalha, as regras avisam que ele acertou um zumbi. */
  strike?(): void;
}

export class ProjectileSystem {
  readonly object = new Group();
  private flying: Projectile[] = [];

  launch(projectile: Projectile) {
    this.object.add(projectile.object);
    this.flying.push(projectile);
  }

  /** O último projétil que a planta lançou e que ainda está no ar. */
  latestFrom(ownerId: string) {
    return this.flying.findLast((projectile) => projectile.ownerId === ownerId);
  }

  /** Acerta com o tiro mais antigo da planta, que é o que chega primeiro. */
  strike(ownerId: string) {
    this.flying.find(({ ownerId: id, strike }) => id === ownerId && strike)?.strike!();
  }

  update(frame: Frame) {
    this.flying = this.flying.filter((projectile) => {
      const alive = projectile.update(frame);
      if (!alive) this.object.remove(projectile.object);
      return alive;
    });
  }
}
