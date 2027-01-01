import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  MeshBasicMaterial,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TAU } from '@/core/math';
import { bare, cartoonInstances, cartoonMesh, placed } from '../render/cartoonMesh';
import { INK, THIN_INK } from '../render/ink';
import { toon } from '../render/toon';
import type { SceneryBuilder } from './types';

const SMOKE = new MeshBasicMaterial({ color: '#f4f1ea' });

interface Place {
  x: number;
  z: number;
  size: number;
  turn?: number;
}

type Point = readonly [number, number, number];

/** Monta um objeto peça por peça, sem sombra: a dele cairia longe de onde ele aparece. */
function assemble({ x, z, size, turn = 0 }: Place) {
  const object = new Group();
  object.position.set(x, 0, z);
  object.rotation.y = turn;
  object.scale.setScalar(size);
  const part = (
    geometry: BufferGeometry,
    color: string,
    [px, py, pz]: Point = [0, 0, 0],
    { ink = INK, glow }: { ink?: Material | null; glow?: string } = {},
  ) => {
    const material = toon({ color, emissive: glow ?? '#000000' });
    const mesh = cartoonMesh(geometry, material, { ink });
    mesh.position.set(px, py, pz);
    object.add(mesh);
    return mesh;
  };
  return { object, part };
}

const box = (width: number, height: number, depth: number, radius = 0.04) =>
  new RoundedBoxGeometry(width, height, depth, 2, radius);

/** Altura do telhado em cada ponto, da cumeeira (0) à beirada (1): íngreme em cima, aberto embaixo. */
const roofHeight = (t: number, wall: number, rise: number) => wall - 0.12 + rise * (1 - t) ** 1.4;

/**
 * A casa: fachada comprida com porta e floreiras, e o telhado laranja descendo para o lado dela.
 * A fachada olha para +z, e a origem fica no pé da porta.
 */
export const cottage =
  (place: Place): SceneryBuilder =>
  ({ random }) => {
    const { object, part } = assemble(place);
    const half = 2.6;
    const wall = 1.75;
    const rise = 2.1;
    const deep = 1.8;
    const eave = deep + 0.5;
    const thin = { ink: THIN_INK };
    const at = (t: number) => ({ y: roofHeight(t, wall, rise), z: t * eave - deep });
    const slopeAt = (t: number) => {
      const [a, b] = [at(Math.max(0, t - 0.05)), at(Math.min(1, t + 0.05))];
      return Math.atan2(a.y - b.y, b.z - a.z);
    };

    // paredes, com as pontas acompanhando a curva do telhado
    const steps = Array.from({ length: 9 }, (_, i) => i / 8);
    const inside = deep / eave;
    const profile = [
      ...steps.map((k) => [-deep * (1 - k), roofHeight(inside * (1 - k), wall, rise)] as const),
      ...steps.slice(1).map((k) => [deep * k, roofHeight(inside * k, wall, rise)] as const),
    ];
    const along = (outline: Shape, length: number) =>
      new ExtrudeGeometry(outline, { depth: length, bevelEnabled: false })
        .translate(0, 0, -length / 2)
        .rotateY(-Math.PI / 2);
    const gable = new Shape();
    gable.moveTo(-deep, 0);
    profile.forEach(([z, y]) => gable.lineTo(z, y));
    gable.lineTo(deep, 0).closePath();
    part(along(gable, half * 2), '#e9dcc0', [0, 0, -deep]);
    part(box(half * 2 + 0.16, 0.34, deep * 2 + 0.16), '#7a6580', [0, 0.15, -deep]);

    // telhado: uma lona curva por baixo e as telhas por cima
    const deck = new Shape();
    const curve = Array.from({ length: 21 }, (_, i) => {
      const t = i / 10 - 1;
      return [t * eave, roofHeight(Math.abs(t), wall, rise)] as const;
    });
    curve.forEach(([z, y], i) => (i ? deck.lineTo(z, y + 0.1) : deck.moveTo(z, y + 0.1)));
    [...curve].reverse().forEach(([z, y]) => deck.lineTo(z, y - 0.06));
    deck.closePath();
    part(along(deck, half * 2 + 0.6), '#a84f27', [0, 0, -deep]);

    const rows = 7;
    const oranges = ['#ee8a3c', '#e57a30', '#f59a48', '#de6e2b'].map((color) => new Color(color));
    const tiles: Matrix4[] = [];
    const tints: Color[] = [];
    for (let row = 0; row < rows; row++) {
      const t = (row + 0.5) / rows;
      const { y, z } = at(t);
      const angle = slopeAt(t);
      const next = at((row + 1) / rows);
      const length = Math.hypot(next.y - at(row / rows).y, next.z - at(row / rows).z) * 1.3;
      for (let x = -half - 0.34; x < half + 0.2;) {
        const width = Math.min(random.range(0.42, 0.74), half + 0.4 - x);
        tiles.push(
          placed(x + width / 2, y + Math.cos(angle) * 0.17, z + Math.sin(angle) * 0.17, {
            rotateX: angle - 0.09 + random.range(-0.025, 0.025),
            rotateZ: random.range(-0.03, 0.03),
          }).multiply(new Matrix4().makeScale(width * 0.99, 1, length)),
        );
        tints.push(random.pick(oranges).clone().multiplyScalar(random.range(0.95, 1.05)));
        x += width;
      }
    }
    object.add(
      cartoonInstances(bare(new BoxGeometry(1, 0.1, 1)), toon(), tiles, {
        colors: tints,
        ink: THIN_INK,
      }),
    );
    part(new CylinderGeometry(0.17, 0.17, half * 2 + 0.7, 10).rotateZ(Math.PI / 2), '#c65f28', [
      0,
      wall + rise + 0.05,
      -deep,
    ]);
    // calha verde-acinzentada na beirada
    part(box(half * 2 + 0.76, 0.18, 0.2), '#7c978c', [0, wall - 0.1, eave - deep + 0.06]);

    // chaminé torta
    part(box(0.62, 1.5, 0.62), '#57525f', [1.35, wall + rise + 0.2, -deep - 0.2]).rotation.z = 0.08;
    part(box(0.5, 0.9, 0.5), '#4b4753', [1.24, wall + rise + 1.2, -deep - 0.2]).rotation.z = -0.12;
    part(box(0.86, 0.22, 0.86), '#6b6575', [1.3, wall + rise + 1.7, -deep - 0.2]).rotation.z = 0.1;

    // janelinha saltada no telhado
    const dormer = at(0.5);
    const sill = dormer.z + 0.52;
    part(box(1.3, 0.8, 1.1), '#d9732f', [-0.55, dormer.y + 0.18, sill - 0.55]);
    part(box(1.06, 0.62, 0.1), '#7a4a30', [-0.55, dormer.y + 0.2, sill + 0.03], thin);
    part(box(0.86, 0.44, 0.12), '#8fdcf0', [-0.55, dormer.y + 0.2, sill + 0.06], thin);
    [-1, 0, 1].forEach((i) => {
      const tile = part(
        box(0.5, 0.12, 1.4),
        i ? '#ee8a3c' : '#f59a48',
        [-0.55 + i * 0.49, dormer.y + 0.68, sill - 0.42],
        thin,
      );
      tile.rotation.x = 0.16;
    });

    // porta dupla de vidro, com reflexos
    const face = 0.05;
    const glass = '#59c9d6';
    part(box(1.56, 1.42, 0.12), '#7a4a30', [0, 0.86, face]);
    for (const x of [-0.36, 0.36]) {
      part(box(0.62, 1.22, 0.14), glass, [x, 0.84, face + 0.03], thin);
      const shine = part(box(0.1, 0.9, 0.02, 0.01), '#c9f4f7', [x - 0.06, 0.86, face + 0.12], {
        ink: null,
      });
      shine.rotation.z = -0.3;
    }
    for (const x of [-0.08, 0.08]) {
      part(new SphereGeometry(0.05, 10, 8), '#ffd75e', [x, 0.8, face + 0.15], thin);
    }
    part(box(1.9, 0.14, 0.5), '#8d7a92', [0, 0.07, 0.3]);
    part(box(1.66, 0.12, 0.28), '#a594a8', [0, 0.2, 0.18]);

    // janelas com floreiras
    const greens = ['#2a8a52', '#3b9c58', '#1f7a4c'];
    for (const [x, petals] of [
      [-1.75, ['#ef5b3f', '#ff8a5c']],
      [1.75, ['#a24fe0', '#ff7fc0']],
    ] as const) {
      part(box(0.98, 0.96, 0.12), '#a4623c', [x, 1.02, face], thin);
      part(box(0.76, 0.74, 0.14), glass, [x, 1.02, face + 0.03], thin);
      const shine = part(box(0.09, 0.6, 0.02, 0.01), '#c9f4f7', [x - 0.05, 1.04, face + 0.12], {
        ink: null,
      });
      shine.rotation.z = -0.35;
      part(box(1.14, 0.3, 0.42), '#a4623c', [x, 0.5, face + 0.26]);
      for (let i = 0; i < 4; i++) {
        const spot = x - 0.42 + i * 0.28;
        part(leafClump(random.range(0.17, 0.23)), greens[i % 3], [spot, 0.74, face + 0.3], thin);
        part(
          new SphereGeometry(random.range(0.085, 0.12), 10, 8),
          petals[i % 2],
          [spot + random.range(-0.06, 0.06), random.range(0.88, 1.02), face + 0.42],
          thin,
        );
      }
    }

    // lampião ao lado da porta
    part(box(0.07, 0.07, 0.3, 0.02), '#2f2a38', [1.02, 1.42, 0.14], { ink: null });
    part(box(0.2, 0.32, 0.2), '#ffd75e', [1.02, 1.2, 0.3], { ...thin, glow: '#8a5f10' });
    for (const y of [1.02, 1.4]) part(box(0.27, 0.07, 0.27, 0.02), '#2f2a38', [1.02, y, 0.3], thin);
    return {
      object,
      // alguém em casa? a chaminé responde
      tap(_at, world) {
        const chimney = object.localToWorld(new Vector3(1.28, wall + rise + 1.9, -deep - 0.2));
        for (let i = 0; i < (world.calm ? 2 : 9); i++) {
          world.scheduler.after(i * 0.13, () =>
            world.particles.spark({
              position: chimney.clone(),
              velocity: new Vector3(0.25 + 0.1 * Math.sin(i), 1.5, 0),
              life: 1.9,
              size: 0.2 + 0.035 * i,
              material: SMOKE,
            }),
          );
        }
      },
    };
  };

const leafClump = (radius: number) => bare(new IcosahedronGeometry(radius, 2)).scale(1, 0.75, 1);

/** Carrinho velho estacionado, de lado. */
export const oldCar =
  (place: Place): SceneryBuilder =>
  () => {
    const { object, part } = assemble(place);
    const thin = { ink: THIN_INK };
    const depth = 1.15;
    const front = depth / 2;
    const extrude = (points: readonly (readonly [number, number])[], thick: number) => {
      const shape = new Shape();
      points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
      shape.closePath();
      return new ExtrudeGeometry(shape, {
        depth: thick,
        bevelSize: 0.05,
        bevelThickness: 0.05,
        bevelSegments: 2,
      }).translate(0, 0, -thick / 2);
    };
    const body = [
      [-1.5, 0.32],
      [1.45, 0.32],
      [1.52, 0.78],
      [1.35, 0.95],
      [-0.75, 0.95],
      [-1.52, 0.76],
    ] as const;
    const cabin = [
      [-0.72, 0.95],
      [1.2, 0.95],
      [0.86, 1.62],
      [-0.28, 1.62],
    ] as const;
    part(extrude(body, depth), '#5fb98a');
    part(extrude(cabin, depth * 0.86), '#7fd0a0');
    part(box(1.2, 0.09, depth * 0.9), '#f1c945', [0.29, 1.68, 0], thin);
    part(box(2.7, 0.1, 0.05, 0.02), '#f1c945', [0.02, 0.7, front + 0.06], { ink: null });
    // vidros
    const glass = front * 0.86 + 0.06;
    for (const window of [
      [
        [-0.52, 1],
        [0.2, 1],
        [0.2, 1.52],
        [-0.2, 1.52],
      ],
      [
        [0.3, 1],
        [1.02, 1],
        [0.76, 1.52],
        [0.3, 1.52],
      ],
    ] as const) {
      const pane = part(extrude(window, 0.02), '#8fdcf0', [0, 0, glass], thin);
      pane.scale.z = 0.5;
    }
    part(box(0.2, 0.06, 0.05, 0.02), '#2c5f55', [0.42, 0.84, front + 0.07], { ink: null });
    // faróis e para-choques
    part(new SphereGeometry(0.12, 12, 8), '#ffd75e', [-1.46, 0.68, front - 0.12], thin);
    part(box(0.12, 0.26, 0.2), '#e0503f', [1.5, 0.72, front - 0.12], thin);
    for (const x of [-1.56, 1.54]) {
      part(box(0.2, 0.18, depth + 0.16, 0.07), '#cfe3df', [x, 0.36, 0], thin);
    }
    for (const x of [-0.92, 0.92]) {
      const wheel = (radius: number, thick: number) =>
        new CylinderGeometry(radius, radius, thick, 22).rotateX(Math.PI / 2);
      part(wheel(0.32, 0.24), '#33394a', [x, 0.3, front]);
      part(wheel(0.16, 0.28), '#cfe3df', [x, 0.3, front + 0.02], thin);
    }
    // antena com um pompom na ponta
    part(new CylinderGeometry(0.025, 0.025, 0.8, 6), '#3e5560', [-1.05, 1.32, 0], { ink: null });
    part(new SphereGeometry(0.13, 12, 10), '#c5d957', [-1.05, 1.74, 0], thin);
    return { object };
  };

/** Hidrante quebrado, com um jato para a esquerda. */
export const hydrant =
  (place: Place): SceneryBuilder =>
  () => {
    const { object, part } = assemble(place);
    const red = '#c2493f';
    const thin = { ink: THIN_INK };
    const tube = (radius: number, height: number) =>
      new CylinderGeometry(radius, radius, height, 18);
    part(tube(0.34, 0.14), '#8f3431', [0, 0.07, 0]);
    part(tube(0.24, 0.75), red, [0, 0.48, 0]);
    part(tube(0.31, 0.12), '#8f3431', [0, 0.86, 0], thin);
    part(new SphereGeometry(0.25, 18, 10, 0, TAU, 0, Math.PI / 2), red, [0, 0.9, 0]);
    part(tube(0.07, 0.14), '#ffd75e', [0, 1.18, 0], thin);
    part(tube(0.13, 0.66).rotateZ(Math.PI / 2), red, [0, 0.58, 0]);
    part(tube(0.15, 0.1).rotateX(Math.PI / 2), '#ffd75e', [0, 0.58, 0.26], thin);
    for (const x of [-0.36, 0.36]) {
      part(tube(0.16, 0.08).rotateZ(Math.PI / 2), '#8f3431', [x, 0.58, 0], thin);
    }
    const water = new CatmullRomCurve3(
      [
        [-0.42, 0.58],
        [-1, 0.72],
        [-1.7, 0.6],
        [-2.4, 0.2],
      ].map(([x, y]) => new Vector3(x, y, 0.02)),
    );
    const jet = part(new TubeGeometry(water, 24, 0.13, 10), '#4cc4ee', undefined, thin);
    const shine = new TubeGeometry(water, 24, 0.045, 6).translate(0, 0.05, 0.12);
    part(shine, '#c9f4ff', undefined, { ink: null });
    return {
      object,
      update: ({ time }) => void (jet.scale.y = 1 + Math.sin(time * 9) * 0.03),
    };
  };

/** Vaso de pedra redondo, com um arbusto cheio de margaridas. */
export const daisyPlanter =
  (place: Place): SceneryBuilder =>
  ({ random }) => {
    const { object, part } = assemble(place);
    const profile = [
      [0, 0],
      [0.6, 0.02],
      [0.96, 0.3],
      [1.12, 0.66],
      [1.2, 0.7],
      [1.18, 0.82],
      [0.96, 0.8],
      [0, 0.7],
    ].map(([x, y]) => new Vector2(x, y));
    part(new LatheGeometry(profile, 32), '#f3eee2').scale.z = 0.85;
    part(new SphereGeometry(0.96, 24, 12), '#2a8a4a', [0, 0.78, 0]).scale.set(1, 0.62, 0.8);

    const petals: Matrix4[] = [];
    const hearts: Matrix4[] = [];
    for (const [x, y, size] of [
      [-0.62, 1, 0.27],
      [-0.1, 1.24, 0.3],
      [0.52, 1.12, 0.28],
      [0.2, 0.86, 0.25],
      [-0.36, 0.8, 0.22],
      [0.78, 0.82, 0.22],
    ] as const) {
      const z = 0.8 * Math.sqrt(Math.max(0, 1 - (x / 0.96) ** 2 - ((y - 0.78) / 0.6) ** 2)) + 0.08;
      const spin = random.range(0, TAU);
      for (let i = 0; i < 8; i++) {
        petals.push(placed(x, y, z, { rotateZ: spin + (i / 8) * TAU, scale: size }));
      }
      hearts.push(placed(x, y, z + 0.05, { scale: size * 0.34 }));
    }
    const petal = bare(new SphereGeometry(1, 10, 6).scale(0.26, 0.46, 0.1).translate(0, 0.62, 0));
    const look = { ink: THIN_INK };
    object.add(
      cartoonInstances(petal, toon({ color: '#ffffff' }), petals, look),
      cartoonInstances(
        bare(new SphereGeometry(1, 12, 8).scale(1, 1, 0.6)),
        toon({ color: '#ffb52e' }),
        hearts,
        look,
      ),
    );
    return { object };
  };

/** Caixa de correio, no canto por onde os zumbis chegam. */
export const mailbox =
  (place: Place): SceneryBuilder =>
  () => {
    const { object, part } = assemble(place);
    part(box(0.14, 1, 0.14), '#7a4a30', [0, 0.5, 0]);
    const body = new Shape();
    body.moveTo(-0.27, 0).lineTo(0.27, 0).lineTo(0.27, 0.26);
    body.absarc(0, 0.26, 0.27, 0, Math.PI);
    body.closePath();
    part(
      new ExtrudeGeometry(body, { depth: 0.8, bevelEnabled: false }).translate(0, 1, -0.4),
      '#e0604c',
    );
    part(new BoxGeometry(0.34, 0.05, 0.04), '#7d2f2b', [0, 1.3, 0.42], { ink: null });
    part(box(0.05, 0.42, 0.05, 0.02), '#ffd75e', [0.32, 1.45, 0.1], { ink: THIN_INK });
    part(box(0.05, 0.16, 0.26, 0.02), '#ffd75e', [0.32, 1.6, 0.2], { ink: THIN_INK });
    return { object };
  };
