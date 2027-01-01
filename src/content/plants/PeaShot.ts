import { Mesh, SphereGeometry, type Vector3 } from 'three';
import type { PlantActor } from '@/engine/actors/PlantActor';
import { withSmoothNormals } from '@/engine/render/cartoonMesh';
import { THIN_INK } from '@/engine/render/ink';
import { characterToon } from '@/engine/render/toon';
import { StraightShot } from './StraightShot';

/** Velocidade da ervilha, em quadrados por segundo. As regras da batalha usam a mesma. */
export const PEA_SPEED = 5.7;
export const PEA_COLORS = ['#a8d858', '#7fbf3f', '#d9f29a'];
const SHAPE = withSmoothNormals(new SphereGeometry(1, 20, 14));
const SHINE = new SphereGeometry(0.24, 10, 8).scale(1, 1, 0.5).translate(-0.3, 0.48, 0.76);
const PEA = characterToon({ color: '#93cf48' });
const LIGHT = characterToon({ color: '#eefbc4' });

/** A ervilha: se espatifa no primeiro zumbi. */
export class PeaShot extends StraightShot {
  constructor(owner: PlantActor, from: Vector3) {
    const pea = new Mesh(SHAPE, PEA);
    super(owner, from, {
      parts: [pea, new Mesh(SHAPE, THIN_INK), new Mesh(SHINE, LIGHT)],
      size: 0.1,
      speed: PEA_SPEED,
      stretch: 0.35,
      colors: PEA_COLORS,
    });
  }
}
