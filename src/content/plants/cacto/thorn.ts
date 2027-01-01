import { ConeGeometry, Mesh, type BufferGeometry, type Vector3 } from 'three';
import type { PlantActor } from '@/engine/actors/PlantActor';
import { withSmoothNormals } from '@/engine/render/cartoonMesh';
import { PLANT_PROP_INK } from '@/engine/render/ink';
import { characterToon } from '@/engine/render/toon';
import { StraightShot } from '../StraightShot';

/** Velocidade do espinho, em quadrados por segundo. As regras da batalha usam a mesma. */
export const THORN_SPEED = 7;
export const THORN_COLORS = ['#c42a1a', '#e2503a', '#8f1c10'];
const THORN = characterToon({ color: '#c62d1c' });
const FLYING = withSmoothNormals(new ConeGeometry(0.36, 1.9, 10).rotateZ(-Math.PI / 2));

/** Uma peça vermelha de espinho, com o contorno. */
export function thornMeshes(shape: BufferGeometry) {
  const thorn = new Mesh(shape, THORN);
  return [thorn, new Mesh(shape, PLANT_PROP_INK)];
}

/** O espinho cuspido: atravessa os zumbis e segue em frente. */
export class ThornShot extends StraightShot {
  constructor(owner: PlantActor, from: Vector3, height?: number) {
    super(owner, from, {
      parts: thornMeshes(FLYING),
      size: 0.16,
      speed: THORN_SPEED,
      stretch: 0.5,
      colors: THORN_COLORS,
      height,
    });
  }
}
