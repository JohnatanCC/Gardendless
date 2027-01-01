import { CylinderGeometry, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bare, paint, withSmoothNormals } from '../render/cartoonMesh';

type Point = readonly [number, number, number];

const box = (width: number, height: number, depth: number, radius: number) =>
  new RoundedBoxGeometry(width, height, depth, 2, radius);
const tube = (radius: number, ...points: Point[]) => {
  const path = new CatmullRomCurve3(
    points.map((point) => new Vector3(...point)),
    false,
    'catmullrom',
    0.2,
  );
  return new TubeGeometry(path, 12, radius, 7);
};
const wheel = (radius: number, width: number) =>
  new CylinderGeometry(radius, radius, width, 18).rotateX(Math.PI / 2);

/** O cortador de grama, em uma peça só. Anda para +x, e a origem fica no chão, no meio dele. */
export function mowerShape() {
  const parts: BufferGeometry[] = [];
  const part = (geometry: BufferGeometry, color: string, [x, y, z]: Point = [0, 0, 0]) =>
    parts.push(paint(bare(geometry.translate(x, y, z)), (paintbrush) => paintbrush.set(color)));

  // cabo, atrás do corpo
  for (const z of [-0.2, 0.2]) part(tube(0.028, [-0.28, 0.3, z], [-0.66, 0.86, z]), '#8b95a5');
  part(tube(0.045, [-0.66, 0.86, -0.27], [-0.66, 0.86, 0.27]), '#39404f');

  // corpo
  part(box(0.86, 0.24, 0.56, 0.08), '#e2483d', [0, 0.3, 0]);
  part(box(0.16, 0.16, 0.5, 0.06), '#f6c945', [0.42, 0.28, 0]);
  part(box(0.6, 0.06, 0.6, 0.02), '#b5322f', [-0.02, 0.21, 0]);

  // motor
  part(new CylinderGeometry(0.19, 0.22, 0.2, 18), '#eef1f4', [-0.02, 0.5, 0]);
  part(new CylinderGeometry(0.13, 0.17, 0.08, 18), '#39404f', [-0.02, 0.64, 0]);
  part(box(0.12, 0.1, 0.12, 0.03), '#8b95a5', [0.24, 0.47, 0.1]);

  for (const x of [-0.28, 0.3]) {
    for (const z of [-0.31, 0.31]) {
      part(wheel(0.16, 0.12), '#343a48', [x, 0.16, z]);
      part(wheel(0.07, 0.14), '#f6c945', [x, 0.16, z]);
    }
  }
  return withSmoothNormals(mergeGeometries(parts));
}
