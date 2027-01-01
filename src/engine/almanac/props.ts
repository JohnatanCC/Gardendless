import { ConeGeometry, Group, IcosahedronGeometry, Mesh, SphereGeometry, Vector3 } from 'three';
import type { Ammo } from '@/domain/battle/training';
import type { Projectile } from '../effects/ProjectileSystem';
import type { Frame } from '../frame';
import { cartoonMesh, withSmoothNormals } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { characterToon } from '../render/toon';

const PEA = withSmoothNormals(new SphereGeometry(0.11, 18, 12));
const THORN = withSmoothNormals(new ConeGeometry(0.06, 0.42, 10).rotateZ(-Math.PI / 2));
const LOOK = {
  pea: { shape: PEA, paint: characterToon({ color: '#93cf48' }) },
  thorn: { shape: THORN, paint: characterToon({ color: '#f6e3a0' }) },
};

/** Um tiro que vem de fora da tela e acerta o zumbi do almanaque. */
export class TrainingShot implements Projectile {
  readonly ownerId = 'almanaque';
  readonly object = new Group();
  readonly shadow = 0.12;
  private arrived = false;

  constructor(
    ammo: Ammo,
    from: Vector3,
    private readonly to: Vector3,
    /** Devolve `false` quando ele para ali; quem erra segue em frente e sai da tela. */
    private readonly onArrive: () => boolean,
  ) {
    const { shape, paint } = LOOK[ammo];
    this.object.add(new Mesh(shape, paint), new Mesh(shape, THIN_INK));
    this.object.position.copy(from);
  }

  update({ dt }: Frame) {
    const { object, to } = this;
    object.position.x += 11 * dt;
    if (!this.arrived && object.position.x >= to.x) {
      this.arrived = true;
      if (!this.onArrive()) return false;
    }
    return object.position.x < 6;
  }
}

/** Um cérebro de desenho, para o lanche. */
export function createBrain() {
  const pink = characterToon({ color: '#f59ab0' });
  const dark = characterToon({ color: '#dd7590' });
  const brain = new Group();
  for (const side of [-1, 1]) {
    for (const [x, y, size] of [
      [-0.08, 0.02, 0.1],
      [0.02, 0.06, 0.115],
      [0.11, 0, 0.09],
      [0.01, -0.03, 0.1],
    ]) {
      const fold = new IcosahedronGeometry(size, 2).translate(x, y, side * 0.065);
      brain.add(cartoonMesh(fold, side * x > 0.05 ? dark : pink, { ink: THIN_INK }));
    }
  }
  return brain;
}
