import {
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  Matrix4,
  type BufferGeometry,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU } from '@/core/math';
import type { HatKind } from '@/domain/battle/types';
import { bare, paint, placed, withSmoothNormals } from '../render/cartoonMesh';
import { characterToon } from '../render/toon';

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

/** Balde de lata virado, com a alça caída na frente. A origem é a base da cabeça. */
const bucket = () =>
  mergeVertices(
    withSmoothNormals(
      mergeGeometries([
        piece(new CylinderGeometry(0.32, 0.43, 0.52, 18), '#aeb9c2', placed(0, 0.68, 0.02)),
        piece(new CylinderGeometry(0.333, 0.333, 0.05, 18), '#8996a1', placed(0, 0.93, 0.02)),
        piece(new CylinderGeometry(0.413, 0.423, 0.05, 18), '#8996a1', placed(0, 0.58, 0.02)),
        piece(new CylinderGeometry(0.47, 0.47, 0.07, 18), '#cfd8de', placed(0, 0.43, 0.02)),
        piece(
          new TorusGeometry(0.5, 0.02, 6, 20, TAU / 2),
          '#5f6b75',
          placed(0, 0.52, 0.02).multiply(new Matrix4().makeRotationX(1.95)),
        ),
      ]),
    ),
  );

/** Uma pintura só para todos os chapéus: eles não piscam com os golpes, como o corpo faz. */
export const HAT_PAINT = characterToon({ vertexColors: true });

const SHAPES: Record<HatKind, () => BufferGeometry> = { pot, bucket };
const built = new Map<HatKind, BufferGeometry>();

/** Montado uma vez e dividido por todos os zumbis que usam o mesmo. */
export function hatShape(kind: HatKind) {
  const shape = built.get(kind) ?? SHAPES[kind]();
  built.set(kind, shape);
  return shape;
}

/** Cor dos cacos de cada um. O som de quebrar tem o mesmo nome do chapéu. */
export const HAT_SHARDS: Record<HatKind, string[]> = {
  pot: ['#c96f45', '#dd8354', '#8f4a2c', '#fffaf0'],
  bucket: ['#aeb9c2', '#cfd8de', '#8996a1', '#5f6b75'],
};
