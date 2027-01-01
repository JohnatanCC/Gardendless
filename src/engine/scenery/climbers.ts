import {
  CatmullRomCurve3,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Shape,
  TubeGeometry,
  Vector3,
} from 'three';
import { bare, cartoonInstances, cartoonMesh, placed } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { toon } from '../render/toon';
import type { SceneryBuilder } from './types';

/** Folha pontuda de comprimento 1, com o cabo na origem e a ponta em +y. */
function leafGeometry(width: number) {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-width, 0.42, 0, 1);
  shape.quadraticCurveTo(width, 0.42, 0, 0);
  return bare(new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 8 }));
}

/** Plantas de folhas largas e escuras, no primeiro plano. */
export const broadLeaves =
  (list: readonly { x: number; z: number; size: number }[]): SceneryBuilder =>
  ({ random }) => {
    const object = new Group();
    const plants = list.map(({ x, z, size }) => {
      const leaves: Matrix4[] = [];
      const veins: Matrix4[] = [];
      for (let i = 0; i < 5; i++) {
        const turn = (i / 4 - 0.5) * 2.5 + random.range(-0.12, 0.12);
        const length = random.range(0.85, 1.05) * (1.1 - Math.abs(turn) * 0.18);
        const at = placed(0, 0, 0.05 * (2 - Math.abs(i - 2)), { rotateZ: turn, scale: length });
        leaves.push(at);
        veins.push(at.clone().multiply(new Matrix4().makeTranslation(0, 0.08, 0.035)));
      }
      const plant = new Group().add(
        cartoonInstances(leafGeometry(0.44), toon({ color: '#17604a' }), leaves),
        cartoonInstances(leafGeometry(0.05).scale(1, 0.8, 1), toon({ color: '#2f8a63' }), veins, {
          ink: null,
        }),
      );
      plant.position.set(x, 0, z);
      plant.scale.setScalar(size);
      object.add(plant);
      return plant;
    });
    return {
      object,
      update({ time }) {
        plants.forEach((plant, i) => (plant.rotation.z = Math.sin(time * 0.7 + i * 2.1) * 0.035));
      },
    };
  };

/** Cipó enroscado na cerca, de `x[0]` a `x[1]`. */
export const vine =
  ({ x, z, height }: { x: readonly [number, number]; z: number; height: number }): SceneryBuilder =>
  ({ random }) => {
    const turns = Math.round((x[1] - x[0]) * 1.6);
    const points = Array.from({ length: turns + 1 }, (_, i) => {
      const k = i / turns;
      const up = i % 2 ? random.range(0.75, 1) : random.range(0.25, 0.5);
      return new Vector3(
        x[0] + (x[1] - x[0]) * k + random.range(-0.15, 0.15),
        height * up,
        z + (i % 2 ? 0.1 : 0.32),
      );
    });
    const curve = new CatmullRomCurve3(points);
    const stem = bare(new TubeGeometry(curve, turns * 10, 0.055, 7));
    const leaves: Matrix4[] = [];
    for (let i = 0; i < turns * 2; i++) {
      const point = curve.getPoint((i + 0.5) / (turns * 2));
      leaves.push(
        placed(point.x, point.y, point.z + 0.06, {
          rotateZ: random.range(-2.4, 2.4),
          scale: random.range(0.2, 0.32),
        }),
      );
    }
    const object = cartoonMesh(stem, toon({ color: '#4c6b3a' }), { ink: THIN_INK });
    object.add(
      cartoonInstances(leafGeometry(0.5), toon({ color: '#2a8a52' }), leaves, {
        ink: THIN_INK,
      }),
    );
    return { object };
  };
