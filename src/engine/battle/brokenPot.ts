import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  LatheGeometry,
  SphereGeometry,
  Vector2,
  type Matrix4,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lerp, TAU } from '@/core/math';
import { bare, paint, placed } from '../render/cartoonMesh';

const CLAY = '#c96f45';
const LIP = '#dd8354';
/** O barro por dentro da quebra, mais claro, e o lado de dentro, na sombra. */
const CHIPPED = '#eba27a';
const INSIDE = '#6b3522';
const CRACK = '#8a4429';
const SOIL = '#5b3a24';
const LIGHT_SOIL = '#7a5233';

/** O meio do vaso, a partir da base da cabeça. */
const CENTER = { x: -0.025, z: -0.025 };
const COLUMNS = 24;
const THICK = 0.035;
const BASE = 0.07;
/** Raio de fora a cada altura: virado para baixo, ele afina para cima. */
const radiusAt = (y: number) => lerp(0.368, 0.288, (y - BASE) / 0.5);

/**
 * O contorno da quebra, coluna por coluna (15° cada), com zero na frente do rosto. Os olhos do zumbi-básico vão de
 * -53° a 92°, entre 0,15 e 0,37 de altura. Fora do buraco, as duas beiradas se encontram.
 */
const HOLE: Record<number, readonly [number, number]> = {
  [-5]: [0.28, 0.28],
  [-4]: [0.16, 0.38],
  [-3]: [0.11, 0.41],
  [-2]: [0.125, 0.47],
  [-1]: [0.105, 0.42],
  0: [0.13, 0.45],
  1: [0.11, 0.4],
  2: [0.14, 0.43],
  3: [0.11, 0.48],
  4: [0.13, 0.43],
  5: [0.145, 0.46],
  6: [0.12, 0.41],
  7: [0.2, 0.36],
  8: [0.29, 0.29],
};
/** A altura da beirada de cima, quebrada, a partir da frente. */
const TOP = [
  0.6, 0.55, 0.62, 0.57, 0.53, 0.58, 0.64, 0.66, 0.6, 0.63, 0.67, 0.65, 0.6, 0.64, 0.67, 0.62, 0.65,
  0.59, 0.62, 0.66, 0.61, 0.56, 0.59, 0.64,
];

type Point = readonly [number, number, number];

const onWall = (column: number, y: number, depth = 0): Point => {
  const angle = (column / COLUMNS) * TAU;
  const radius = radiusAt(y) - depth;
  return [CENTER.x + Math.sin(angle) * radius, y, CENTER.z + Math.cos(angle) * radius];
};

/** Quadriláteros de uma cor só. Com `soft`, a luz passa de um para o outro sem quina. */
function sheet(quads: readonly (readonly Point[])[], color: string, soft = false) {
  const corners = quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners.flat()), 3));
  geometry.computeVertexNormals();
  if (soft) {
    const { position, normal } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i) - CENTER.x, position.getZ(i) - CENTER.z];
      const length = Math.hypot(x, z);
      normal.setXYZ(i, x / length, 0.15, z / length);
    }
  }
  return paint(geometry, (brush) => brush.set(color));
}

/** A parede, com a espessura do barro à mostra onde quebrou. */
function wall() {
  const outside: Point[][] = [];
  const inside: Point[][] = [];
  const chipped: Point[][] = [];
  const edgesOf = (column: number) => {
    const turn = column > COLUMNS / 2 ? column - COLUMNS : column;
    const [low, high] = HOLE[turn] ?? [0.29, 0.29];
    return { low, high, top: TOP[((column % COLUMNS) + COLUMNS) % COLUMNS] };
  };
  const band = (i: number, from: [number, number], to: [number, number]) => {
    const points = (depth: number) => [
      onWall(i, from[0], depth),
      onWall(i + 1, from[1], depth),
      onWall(i + 1, to[1], depth),
      onWall(i, to[0], depth),
    ];
    outside.push(points(0));
    inside.push(points(THICK).reverse());
  };
  /** A beirada, virada para cima ou para baixo. */
  const rim = (i: number, [a, b]: [number, number], up: boolean) => {
    const points = [onWall(i, a), onWall(i + 1, b), onWall(i + 1, b, THICK), onWall(i, a, THICK)];
    chipped.push(up ? points : points.reverse());
  };
  for (let i = 0; i < COLUMNS; i++) {
    const [a, b] = [edgesOf(i), edgesOf(i === COLUMNS - 1 ? 0 : i + 1)];
    band(i, [BASE, BASE], [a.low, b.low]);
    band(i, [a.high, b.high], [a.top, b.top]);
    rim(i, [a.top, b.top], true);
    if (a.low === a.high && b.low === b.high) continue;
    rim(i, [a.low, b.low], true);
    rim(i, [a.high, b.high], false);
  }
  return [sheet(outside, CLAY, true), sheet(inside, INSIDE), sheet(chipped, CHIPPED)];
}

/** Uma rachadura: um risco que afina, rente à parede. Cada ponto é [coluna, altura, meia largura]. */
const crack = (points: readonly (readonly [number, number, number])[]) =>
  sheet(
    points.slice(1).map((to, i) => {
      const from = points[i];
      return [
        onWall(from[0] - from[2], from[1], -0.004),
        onWall(from[0] + from[2], from[1], -0.004),
        onWall(to[0] + to[2], to[1], -0.004),
        onWall(to[0] - to[2], to[1], -0.004),
      ];
    }),
    CRACK,
    true,
  );

const piece = (geometry: BufferGeometry, color: string, place: Matrix4) =>
  paint(bare(geometry).applyMatrix4(place), (brush) => brush.set(color));
const lathe = (profile: readonly (readonly [number, number])[], color: string) =>
  piece(
    new LatheGeometry(
      profile.map(([radius, y]) => new Vector2(radius, y)),
      COLUMNS,
    ),
    color,
    placed(CENTER.x, 0, CENTER.z),
  );
const ball = () => new SphereGeometry(0.05, 9, 6);

/** A margarida, ainda viva, plantada na terra. */
function daisy() {
  const { x, z } = CENTER;
  const y = 0.93;
  return [
    piece(new CylinderGeometry(0.018, 0.024, 0.28, 6), '#4d9a3a', placed(x, 0.79, z)),
    ...[-1, 1].map((side) =>
      piece(
        ball(),
        '#62b548',
        placed(x + side * 0.06, 0.755, z + 0.01, { rotateZ: side * 0.5, scale: 1.25, scaleY: 0.4 }),
      ),
    ),
    ...Array.from({ length: 6 }, (_, i) => {
      const angle = (i / 6) * TAU;
      const [dx, dy] = [Math.cos(angle) * 0.075, Math.sin(angle) * 0.075];
      return piece(ball(), '#fffaf0', placed(x + dx, y + dy, z + 0.01));
    }),
    piece(ball(), '#ffc93a', placed(x, y, z + 0.04)),
  ];
}

/**
 * Vaso virado na cabeça até a altura da boca, quebrado na frente dos olhos e no fundo, que fica em cima e mostra a
 * terra com a flor plantada. A origem é a base da cabeça.
 */
export const brokenPot = () =>
  mergeGeometries([
    ...wall(),
    // a boca do vaso, embaixo
    lathe(
      [
        [0.335, 0.095],
        [0.335, 0.005],
        [0.398, 0.005],
        [0.39, 0.095],
        [0.335, 0.095],
      ],
      LIP,
    ),
    crack([
      [7.6, 0.33, 0.13],
      [8.4, 0.39, 0.09],
      [8.9, 0.37, 0.07],
      [9.7, 0.45, 0],
    ]),
    crack([
      [4, 0.525, 0.14],
      [4.3, 0.495, 0.07],
      [3.9, 0.47, 0],
    ]),
    crack([
      [-4.6, 0.33, 0.12],
      [-5.6, 0.39, 0.07],
      [-6.2, 0.37, 0],
    ]),
    // a terra, um monte que aparece pela quebra
    lathe(
      [
        [0, 0.5],
        [0.268, 0.5],
        [0.262, 0.57],
        [0.2, 0.635],
        [0.1, 0.672],
        [0, 0.682],
      ],
      SOIL,
    ),
    ...(
      [
        [0.13, 0.655, 0.07, 0.8],
        [-0.15, 0.645, 0.06, 0.7],
        [0.02, 0.655, 0.16, 0.6],
        [-0.04, 0.665, -0.13, 0.8],
      ] as const
    ).map(([x, y, z, scale]) =>
      piece(ball(), LIGHT_SOIL, placed(CENTER.x + x, y, CENTER.z + z, { scale, scaleY: 0.6 })),
    ),
    ...daisy(),
  ]);
