import { CylinderGeometry, SphereGeometry, type BufferGeometry, type Matrix4 } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU } from '@/core/math';
import { bare, paint, placed, withSmoothNormals } from '../render/cartoonMesh';

function piece(geometry: BufferGeometry, color: string, place: Matrix4) {
  return paint(bare(geometry).applyMatrix4(place), (brush) => brush.set(color));
}
const ball = () => new SphereGeometry(0.05, 9, 6);

/** Vaso de flor virado na cabeça, com a margarida ainda viva. A origem é a base da cabeça. */
const pot = () =>
  mergeVertices(
    withSmoothNormals(
      mergeGeometries([
        piece(new CylinderGeometry(0.21, 0.31, 0.38, 14), '#c96f45', placed(0, 0.63, 0.02)),
        piece(new CylinderGeometry(0.35, 0.35, 0.12, 14), '#dd8354', placed(0, 0.45, 0.02)),
        piece(new CylinderGeometry(0.022, 0.022, 0.2, 6), '#4d9a3a', placed(0, 0.9, 0.02)),
        ...Array.from({ length: 6 }, (_, i) => {
          const angle = (i / 6) * TAU;
          const petal = [Math.cos(angle) * 0.075, 1.02 + Math.sin(angle) * 0.075] as const;
          return piece(ball(), '#fffaf0', placed(petal[0], petal[1], 0.03));
        }),
        piece(ball(), '#ffc93a', placed(0, 1.02, 0.06)),
      ]),
    ),
  );

let built: BufferGeometry | null = null;

/** Montado uma vez e dividido por todos os zumbis de vaso. */
export function potShape() {
  built ??= pot();
  return built;
}
