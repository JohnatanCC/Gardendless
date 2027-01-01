import {
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp, smoothstep, TAU } from '@/core/math';
import { createRandom, type Random } from '@/core/random';
import type { Frame } from '../frame';
import {
  bare,
  cartoonInstances,
  cartoonMesh,
  paint,
  placed,
  rounded,
  withSmoothNormals,
} from '../render/cartoonMesh';
import { INK, THIN_INK } from '../render/ink';
import { toon } from '../render/toon';
import type { GardenWorld } from '../world/GardenWorld';
import type { SceneryBuilder, SceneryContext } from './types';

/** Bolota de folhas: x, y, z e raio. */
type Ball = readonly [number, number, number, number];
/** Cor de baixo (sombra) e de cima (luz). */
type LeafColors = readonly [low: string, high: string];

type Look = Pick<SceneryContext, 'random' | 'lowDetail'>;

const FORWARD = new Vector3(0, 0, 1);
/** O que cai quando se sacode uma árvore ou um arbusto. */
const LEAVES = ['#5fae3c', '#8fce55', '#3f8f35'];

interface Crown {
  geometry: BufferGeometry;
  leaf: BufferGeometry;
  matrices: Matrix4[];
  colors: Color[];
}

/** Esculpir uma copa é o que mais demora ao montar um jardim, então cada uma é feita uma vez só. */
const crowns = new Map<string, Crown>();

/** Copa feita de bolotas, com marquinhas de folha por cima. */
export function leafyBlob(
  balls: readonly Ball[],
  colors: LeafColors,
  marks: number,
  { random, lowDetail }: Look,
) {
  const seed = Math.floor(random.next() * 1e9);
  const key = JSON.stringify([balls, colors, marks, lowDetail, seed]);
  let crown = crowns.get(key);
  if (!crown) {
    crown = sculpt(balls, colors, marks, { random: createRandom(seed), lowDetail });
    crowns.set(key, crown);
  }
  const blob = new Group().add(
    new Mesh(crown.geometry, toon({ vertexColors: true })),
    new Mesh(crown.geometry, INK),
  );
  const { leaf, matrices, colors: tints } = crown;
  if (matrices.length) {
    const leaves = new InstancedMesh(leaf, toon(), matrices.length);
    matrices.forEach((matrix, i) => {
      leaves.setMatrixAt(i, matrix);
      leaves.setColorAt(i, tints[i]);
    });
    blob.add(leaves);
  }
  return blob;
}

function sculpt(
  balls: readonly Ball[],
  [low, high]: LeafColors,
  marks: number,
  { random, lowDetail }: Look,
): Crown {
  const lowColor = new Color(low);
  const highColor = new Color(high);
  const bottom = Math.min(...balls.map(([, y, , r]) => y - r));
  const top = Math.max(...balls.map(([, y, , r]) => y + r));

  const parts = balls.map(([x, y, z, radius]) => {
    const ball = bare(new IcosahedronGeometry(1, lowDetail ? 2 : 4));
    const points = ball.attributes.position;
    const phase = random.range(0, 9);
    const point = new Vector3();
    for (let i = 0; i < points.count; i++) {
      point.fromBufferAttribute(points, i);
      const bumps = Math.abs(
        Math.sin(point.x * 4.6 + phase) * Math.cos(point.y * 4.2 + phase * 2) +
          Math.sin(point.z * 5 + phase),
      );
      point.multiplyScalar(radius * (1 + 0.07 * (bumps - 0.6)));
      points.setXYZ(i, x + point.x, y + point.y, z + point.z);
    }
    return rounded(ball);
  });
  const geometry = paint(mergeGeometries(parts), (color, _x, y) =>
    color.copy(lowColor).lerp(highColor, smoothstep((y - bottom) / (top - bottom), 0.12, 0.95)),
  );
  return {
    geometry: withSmoothNormals(geometry),
    ...leafMarks(balls, lowColor, highColor, marks, { random, lowDetail }),
  };
}

function leafMarks(
  balls: readonly Ball[],
  low: Color,
  high: Color,
  count: number,
  { random, lowDetail }: Look,
) {
  const dark = low.clone().multiplyScalar(0.82);
  const light = high.clone().lerp(new Color('#f4ffb0'), 0.35);
  const matrices: Matrix4[] = [];
  const colors: Color[] = [];
  for (let i = 0; i < count; i++) {
    const [x, y, z, radius] = random.pick(balls);
    const out = new Vector3(
      random.range(-1, 1),
      random.range(-0.45, 1),
      random.range(0.05, 1),
    ).normalize();
    const point = out
      .clone()
      .multiplyScalar(radius * 1.015)
      .add(new Vector3(x, y, z));
    const hidden = balls.some(
      ([bx, by, bz, r]) => point.distanceTo(new Vector3(bx, by, bz)) < r * 0.97,
    );
    if (hidden) continue;
    const turn = new Quaternion()
      .setFromUnitVectors(FORWARD, out)
      .multiply(new Quaternion().setFromAxisAngle(FORWARD, random.range(0, TAU)));
    const size = radius * random.range(0.045, 0.08);
    matrices.push(new Matrix4().compose(point, turn, new Vector3(size, size * 1.25, size)));
    colors.push(out.y > 0.25 && out.x < 0.55 ? light : dark);
  }
  const leaf = bare(
    new SphereGeometry(1, lowDetail ? 6 : 8, lowDetail ? 4 : 5).scale(0.55, 1, 0.16),
  );
  return { leaf, matrices, colors };
}

/** Faz cada peça balançar de leve, fora de compasso com as outras. Um clique sacode a mais próxima. */
function swayer(random: Random, amount: number) {
  const list: { object: Object3D; phase: number; shake: number }[] = [];
  return {
    add: (object: Object3D) => void list.push({ object, phase: random.range(0, 6), shake: 0 }),
    tap(at: Vector3, world: GardenWorld) {
      const point = new Vector3();
      const farness = ({ object }: { object: Object3D }) =>
        object.getWorldPosition(point).setY(at.y).distanceTo(at);
      const nearest = list.reduce((a, b) => (farness(b) < farness(a) ? b : a));
      nearest.shake = 1;
      world.particles.burst(at, {
        colors: LEAVES,
        count: world.calm ? 3 : 14,
        speed: 1.3,
        lift: 1.4,
        size: 0.07,
      });
    },
    update({ time, dt }: Frame) {
      for (const item of list) {
        const { object, phase } = item;
        item.shake = damp(item.shake, 0, 3, dt);
        object.rotation.z =
          Math.sin(time * 0.8 + phase) * amount + Math.sin(time * 24) * 0.05 * item.shake;
        object.rotation.x = Math.sin(time * 0.63 + phase) * amount * 0.6;
      }
    },
  };
}

export interface Tree {
  x: number;
  z: number;
  size: number;
  /** `round` é baixa e larga; `tall` é alta e fina. */
  shape: 'round' | 'tall';
  colors: LeafColors;
}

const CROWNS: Record<Tree['shape'], { trunk: number; balls: (height: number) => Ball[] }> = {
  tall: {
    trunk: 3.3,
    balls: (h) => [
      [0, h + 0.5, 0, 1.15],
      [0.15, h + 1.75, 0, 0.95],
      [-0.8, h - 0.05, 0.25, 0.8],
      [0.9, h + 0.1, 0.2, 0.82],
      [0.1, h + 2.65, 0, 0.6],
    ],
  },
  round: {
    trunk: 2.5,
    balls: (h) => [
      [0, h + 0.55, 0, 1.3],
      [-1.15, h + 0.1, 0.2, 0.95],
      [1.2, h + 0.15, 0.15, 1.0],
      [-0.55, h + 1.25, 0.1, 0.9],
      [0.65, h + 1.3, 0.1, 0.92],
      [0.05, h - 0.1, 0.7, 0.8],
    ],
  },
};

export const trees =
  (list: readonly Tree[]): SceneryBuilder =>
  (context) => {
    const { random } = context;
    const object = new Group();
    const sway = swayer(random, 0.012);
    for (const { x, z, size, shape, colors } of list) {
      const { trunk: height, balls } = CROWNS[shape];
      const trunk = new CylinderGeometry(0.17, 0.34, height, 12, 6);
      const points = trunk.attributes.position;
      for (let i = 0; i < points.count; i++) {
        const up = points.getY(i) / height + 0.5;
        const flare = 1 + 0.5 * (1 - up) ** 4;
        points.setX(i, points.getX(i) * flare + Math.sin(up * 2.6) * 0.16);
        points.setZ(i, points.getZ(i) * flare);
      }
      trunk.translate(0, height / 2, 0).computeVertexNormals();
      const crown = leafyBlob(balls(height), colors, 150, context);
      const tree = new Group().add(cartoonMesh(trunk, toon({ color: '#a26b48' })), crown);
      tree.scale.setScalar(size);
      tree.position.set(x, -0.05, z);
      object.add(tree);
      sway.add(crown);
    }
    return { object, update: sway.update, tap: sway.tap };
  };

export interface Bush {
  x: number;
  z: number;
  size: number;
  colors: LeafColors;
  /** Cor das florzinhas; sem ela, é só folha. */
  flowers?: string;
}

const BUSH: readonly Ball[] = [
  [0, 0.42, 0, 0.62],
  [-0.62, 0.28, 0.08, 0.44],
  [0.64, 0.3, 0.05, 0.47],
  [-0.28, 0.72, -0.05, 0.42],
  [0.33, 0.74, -0.02, 0.4],
];

export const bushes =
  (list: readonly Bush[] | ((random: Random) => Bush[])): SceneryBuilder =>
  (context) => {
    const { random } = context;
    const object = new Group();
    const sway = swayer(random, 0.01);
    for (const { x, z, size, colors, flowers } of typeof list === 'function'
      ? list(random)
      : list) {
      const bush = leafyBlob(BUSH, colors, 34, context);
      bush.scale.setScalar(size);
      bush.position.set(x, -0.06, z);
      object.add(bush);
      sway.add(bush);
      if (!flowers) continue;
      const matrices = Array.from({ length: 11 }, (_, i) => {
        const [bx, by, bz, radius] = BUSH[i % BUSH.length];
        const point = new Vector3(random.range(-1, 1), random.range(0.15, 1), random.range(0.2, 1))
          .setLength(radius * 1.04)
          .add(new Vector3(bx, by, bz))
          .multiplyScalar(size);
        return placed(x + point.x, point.y - 0.06, z + point.z, { scale: 0.055 * size });
      });
      object.add(
        cartoonInstances(bare(new IcosahedronGeometry(1, 2)), toon({ color: flowers }), matrices, {
          ink: THIN_INK,
        }),
      );
    }
    return { object, update: sway.update, tap: sway.tap };
  };
