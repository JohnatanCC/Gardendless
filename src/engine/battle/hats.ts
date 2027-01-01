import { LatheGeometry, TorusGeometry, Matrix4, Vector2, type BufferGeometry } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU } from '@/core/math';
import type { HatKind } from '@/domain/battle/types';
import { bare, paint, placed, withSmoothNormals } from '../render/cartoonMesh';
import { patchMaterial } from '../render/patchMaterial';
import { characterToon } from '../render/toon';
import { brokenPot } from './brokenPot';

function piece(geometry: BufferGeometry, color: string, place: Matrix4) {
  return paint(bare(geometry).applyMatrix4(place), (brush) => brush.set(color));
}

/** O vaso quebrado (`brokenPot.ts`), pronto para o contorno. */
const pot = () => mergeVertices(withSmoothNormals(brokenPot()));

/** Uma parede que dá a volta no balde. O perfil é [raio, altura], de baixo para cima por fora. */
const wall = (profile: [number, number][], color: string) =>
  piece(
    new LatheGeometry(
      profile.map(([radius, y]) => new Vector2(radius, y)),
      20,
    ),
    color,
    placed(-0.025, 0, -0.025),
  );

/** Balde de lata virado, oco, com a cabeça enfiada nele e a alça caída na frente. A origem é a base da cabeça. */
const bucket = () =>
  mergeVertices(
    withSmoothNormals(
      mergeGeometries([
        // por fora, da boca até o fundo, que fica em cima
        wall(
          [
            [0.332, 0.29],
            [0.262, 0.72],
            [0, 0.72],
          ],
          '#aeb9c2',
        ),
        // por dentro, do fundo de volta à boca
        wall(
          [
            [0, 0.69],
            [0.242, 0.69],
            [0.31, 0.29],
          ],
          '#56626c',
        ),
        // os frisos e a boca enrolada
        wall(
          [
            [0.264, 0.68],
            [0.28, 0.685],
            [0.274, 0.725],
            [0.255, 0.735],
          ],
          '#8996a1',
        ),
        wall(
          [
            [0.31, 0.4],
            [0.326, 0.405],
            [0.32, 0.44],
            [0.3, 0.445],
          ],
          '#8996a1',
        ),
        wall(
          [
            [0.308, 0.33],
            [0.308, 0.275],
            [0.352, 0.275],
            [0.346, 0.33],
            [0.315, 0.335],
          ],
          '#cfd8de',
        ),
        piece(
          new TorusGeometry(0.365, 0.015, 6, 20, TAU / 2),
          '#5f6b75',
          placed(-0.025, 0.36, -0.025).multiply(new Matrix4().makeRotationX(1.95)),
        ),
      ]),
    ),
  );

/** Uma pintura só para todos os chapéus: eles não piscam com os golpes, como o corpo faz. */
export const HAT_PAINT = patchMaterial(
  characterToon({ vertexColors: true }),
  'over-hair',
  (shader) => {
    // vale como se estivesse um tiquinho mais perto da câmera: as pontas do cabelo não furam a lata
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       vec4 nearer = projectionMatrix * (mvPosition + vec4(0., 0., .09, 0.));
       gl_Position.z = nearer.z / nearer.w * gl_Position.w;`,
    );
  },
);

const SHAPES: Record<HatKind, () => BufferGeometry> = { pot, bucket };
const built = new Map<HatKind, BufferGeometry>();

/** Montado uma vez e dividido por todos os zumbis que usam o mesmo. */
export function hatShape(kind: HatKind) {
  const shape = built.get(kind) ?? SHAPES[kind]();
  built.set(kind, shape);
  return shape;
}

/** Quanto cada um pende para o lado, em radianos. Torto, o vaso taparia um olho. */
export const HAT_TILT: Record<HatKind, number> = { pot: 0.02, bucket: 0.1 };

/** Cor dos cacos de cada um. O som de quebrar tem o mesmo nome do chapéu. */
export const HAT_SHARDS: Record<HatKind, string[]> = {
  pot: ['#c96f45', '#dd8354', '#8f4a2c', '#5b3a24', '#fffaf0'],
  bucket: ['#aeb9c2', '#cfd8de', '#8996a1', '#5f6b75'],
};
