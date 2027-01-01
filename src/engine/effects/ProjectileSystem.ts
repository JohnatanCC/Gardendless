import { Group, Vector3, type Object3D } from 'three';
import type { Lean } from '../battle/lean';
import type { Frame } from '../frame';
import type { GroundShadows } from '../world/GroundShadows';

/** Algo arremessado. Cada planta define o voo e o impacto do seu. */
export interface Projectile {
  readonly object: Object3D;
  /** Id da planta que lançou. */
  readonly ownerId: string;
  /** Raio da sombra no chão. O que brilha não tem. */
  readonly shadow?: number;
  /** Avança o voo. Devolve `false` quando acertar, para sair de cena. */
  update(frame: Frame): boolean;
  /** Na batalha, as regras avisam que ele acertou um zumbi. */
  strike?(): void;
  /** Atravessou um zumbi e segue em frente. */
  pierce?(): void;
}

export class ProjectileSystem {
  readonly object = new Group();
  /** Avisa onde cada tiro terminou. */
  onLand: ((at: Vector3) => void) | null = null;
  private flying: Projectile[] = [];
  private readonly ground = new Vector3();

  launch(projectile: Projectile) {
    this.object.add(projectile.object);
    this.flying.push(projectile);
  }

  /** O último projétil que a planta lançou e que ainda está no ar. */
  latestFrom(ownerId: string) {
    return this.flying.findLast((projectile) => projectile.ownerId === ownerId);
  }

  /** Acerta com o tiro mais antigo da planta, que é o que chega primeiro. */
  strike(ownerId: string, stops: boolean) {
    const shot = this.flying.find(({ ownerId: id, strike }) => id === ownerId && strike);
    if (stops) shot?.strike?.();
    else shot?.pierce?.();
  }

  castShadows(shadows: GroundShadows, lean: Lean) {
    for (const { object, shadow } of this.flying) {
      if (!shadow) continue;
      const { x, z } = lean.undo(this.ground.copy(object.position));
      shadows.cast(x, z, shadow);
    }
  }

  update(frame: Frame) {
    this.flying = this.flying.filter((projectile) => {
      const alive = projectile.update(frame);
      if (alive) return true;
      this.object.remove(projectile.object);
      this.onLand?.(projectile.object.position);
      return false;
    });
  }
}
