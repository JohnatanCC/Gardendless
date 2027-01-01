import {
  CanvasTexture,
  Color,
  ConeGeometry,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
} from 'three';
import { TAU } from '@/core/math';
import type { Random } from '@/core/random';
import { gridDepth, gridWidth } from '@/domain/grid';
import { withCloudShadow } from '../render/atmosphere';
import { bare, cartoonInstances, placed } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { toon } from '../render/toon';
import type { SceneryBuilder } from './types';

interface Area {
  x: readonly [from: number, to: number];
  z: readonly [from: number, to: number];
}

/** Um pedaço de chão liso. */
export const floor =
  ({ x, z }: Area, color: string, y = -0.03): SceneryBuilder =>
  ({ time }) => {
    const object = new Mesh(
      new PlaneGeometry(x[1] - x[0], z[1] - z[0]).rotateX(-Math.PI / 2),
      withCloudShadow(toon({ color }), time),
    );
    object.position.set((x[0] + x[1]) / 2, y, (z[0] + z[1]) / 2);
    return { object };
  };

const SLABS = 3;
const SLAB_SIZE = 1.35;

/** Lajotas gastas, com rachaduras e musgo nas frestas. A textura se repete. */
function slabTexture(random: Random) {
  const size = 768;
  const slab = size / SLABS;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d')!;
  pen.lineCap = 'round';
  pen.fillStyle = '#84777c';
  pen.fillRect(0, 0, size, size);
  for (let row = 0; row < SLABS; row++) {
    for (let col = 0; col < SLABS; col++) {
      const x = col * slab;
      const y = row * slab;
      pen.fillStyle = random.pick(['#c9bcb6', '#c1b3af', '#cfc3bb', '#c5b8b4']);
      pen.beginPath();
      pen.roundRect(x + 4, y + 4, slab - 8, slab - 8, 13);
      pen.fill();
      pen.strokeStyle = '#e2dbd6';
      pen.lineWidth = 5;
      pen.beginPath();
      pen.moveTo(x + 16, y + 10);
      pen.lineTo(x + slab - 20, y + 10);
      pen.stroke();
      if (random.next() < 0.7) {
        pen.strokeStyle = '#93868a';
        pen.lineWidth = 3.5;
        let [px, py] = [x + random.range(0.2, 0.8) * slab, y + 6];
        pen.beginPath();
        pen.moveTo(px, py);
        for (let i = 0; i < 5; i++) {
          px += random.range(-34, 34);
          py += random.range(22, 46);
          pen.lineTo(px, py);
        }
        pen.stroke();
      }
      pen.fillStyle = '#7fa866';
      for (let i = 0; i < 3; i++) {
        if (random.next() < 0.45) continue;
        pen.beginPath();
        pen.ellipse(
          x + random.range(0.12, 0.88) * slab,
          y + 3,
          random.range(6, 15),
          random.range(3, 6),
          0,
          0,
          TAU,
        );
        pen.fill();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Calçada de lajotas. */
export const paving =
  ({ x, z }: Area): SceneryBuilder =>
  ({ random, time }) => {
    const width = x[1] - x[0];
    const depth = z[1] - z[0];
    const map = slabTexture(random);
    map.repeat.set(width / (SLABS * SLAB_SIZE), depth / (SLABS * SLAB_SIZE));
    const object = new Mesh(
      new PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
      withCloudShadow(toon({ map }), time),
    );
    object.position.set((x[0] + x[1]) / 2, -0.012, (z[0] + z[1]) / 2);
    return { object };
  };

/** Hera nas beiradas do gramado, em moitinhas soltas, com uma florzinha aqui e ali. */
export const ivyBorder: SceneryBuilder = ({ grid, random }) => {
  const x0 = gridWidth(grid) / 2 + 0.06;
  const z0 = gridDepth(grid) / 2 + 0.06;
  const greens = ['#1f7a4c', '#2a8a52', '#3b9c58', '#18683f'].map((color) => new Color(color));
  const petals = ['#ffd75e', '#ff8fb6', '#ffffff'].map((color) => new Color(color));
  const leaves: Matrix4[] = [];
  const leafColors: Color[] = [];
  const flowers: Matrix4[] = [];
  const flowerColors: Color[] = [];
  const put = (x: number, z: number) => {
    // junta as folhas em moitas e deixa a borda do gramado aparecer entre elas
    const patch = Math.sin(x * 2.1 + z * 1.3) + Math.sin(x * 0.9 - z * 2.7 + 2);
    if (patch < random.range(-0.7, 0.5)) return;
    const at = [x + random.range(-0.09, 0.09), z + random.range(-0.09, 0.09)] as const;
    leaves.push(
      placed(at[0], random.range(0.02, 0.06), at[1], {
        rotateY: random.range(0, TAU),
        rotateX: random.range(-0.3, 0.3),
        scale: random.range(0.09, 0.16),
      }),
    );
    leafColors.push(random.pick(greens));
    if (random.next() > 0.045) return;
    flowers.push(placed(at[0], 0.13, at[1], { scale: 0.06 }));
    flowerColors.push(random.pick(petals));
  };
  const step = 0.1;
  for (let x = -x0; x <= x0; x += step) [-z0, z0].forEach((z) => put(x, z));
  for (let z = -z0; z <= z0; z += step) [-x0, x0].forEach((x) => put(x, z));

  const leaf = bare(new ConeGeometry(0.62, 2.6, 6).rotateX(Math.PI / 2).scale(1, 0.4, 1));
  const object = cartoonInstances(leaf, toon(), leaves, { colors: leafColors, ink: THIN_INK });
  object.add(
    cartoonInstances(bare(new IcosahedronGeometry(1, 1)), toon(), flowers, {
      colors: flowerColors,
      ink: THIN_INK,
    }),
  );
  return { object };
};

interface PlankFenceOptions {
  x: readonly [from: number, to: number];
  z: number;
  height: number;
  colors: readonly string[];
}

/** Cerca velha de tábuas tortas, com uns remendos pregados por cima. */
export const plankFence =
  ({ x, z, height, colors }: PlankFenceOptions): SceneryBuilder =>
  ({ random }) => {
    const palette = colors.map((color) => new Color(color));
    const outline = new Shape();
    outline.moveTo(-0.5, 0).lineTo(0.5, 0).lineTo(0.47, 0.93).lineTo(0.3, 1);
    outline.lineTo(-0.46, 0.95).closePath();
    const plank = bare(new ExtrudeGeometry(outline, { depth: 0.12, bevelEnabled: false }));
    const planks: Matrix4[] = [];
    const tints: Color[] = [];
    const put = (matrix: Matrix4, width: number, length: number) => {
      planks.push(matrix.multiply(new Matrix4().makeScale(width, length, 1)));
      tints.push(random.pick(palette).clone().multiplyScalar(random.range(0.93, 1.07)));
    };
    for (let at = x[0]; at < x[1];) {
      const width = random.range(0.34, 0.52);
      const lean = placed(at + width / 2, -0.05, z + random.range(-0.03, 0.03), {
        rotateZ: random.range(-0.055, 0.055),
      });
      put(lean, width, height * random.range(0.86, 1.12));
      at += width * 0.96;
    }
    const nails: Matrix4[] = [];
    for (let at = x[0] + 1.6; at < x[1] - 1.6; at += random.range(3.2, 5)) {
      const length = random.range(1.1, 1.6);
      const turn = random.range(-0.28, 0.28);
      const y = height * random.range(0.42, 0.62);
      put(placed(at, y, z + 0.14, { rotateZ: Math.PI / 2 + turn }), 0.24, length);
      for (const along of [0.14, 0.86]) {
        const reach = along * length;
        const side = [at - Math.cos(turn) * reach, y - Math.sin(turn) * reach] as const;
        nails.push(placed(side[0], side[1], z + 0.29, { scale: 0.045 }));
      }
    }
    const object = cartoonInstances(plank, toon(), planks, { colors: tints, ink: THIN_INK });
    const nail = bare(new IcosahedronGeometry(1, 1));
    object.add(cartoonInstances(nail, toon({ color: '#5b4a5c' }), nails, { ink: null }));
    return { object };
  };

/** Amarelinha pintada na calçada: um sol e as casas de 1 a 7. */
export const hopscotch =
  ({ x, z, width }: { x: number; z: number; width: number }): SceneryBuilder =>
  () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 192;
    const pen = canvas.getContext('2d')!;
    pen.lineCap = pen.lineJoin = 'round';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';

    pen.strokeStyle = '#f0ae1c';
    pen.lineWidth = 12;
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * TAU;
      pen.beginPath();
      pen.moveTo(100 + Math.cos(angle) * 58, 96 + Math.sin(angle) * 58);
      pen.lineTo(100 + Math.cos(angle) * 82, 96 + Math.sin(angle) * 82);
      pen.stroke();
    }
    pen.beginPath();
    pen.arc(100, 96, 42, 0, TAU);
    pen.stroke();
    pen.lineWidth = 8;
    pen.beginPath();
    pen.arc(100, 98, 20, 0.3, Math.PI - 0.3);
    pen.stroke();

    const size = 90;
    const box = (label: string, left: number, top: number, color: string) => {
      pen.strokeStyle = pen.fillStyle = color;
      pen.lineWidth = 9;
      pen.strokeRect(left, top, size, size);
      pen.font = 'bold 62px sans-serif';
      pen.fillText(label, left + size / 2, top + size / 2 + 4);
    };
    const middle = 96 - size / 2;
    box('1', 226, middle, '#3fae6a');
    box('2', 326, middle, '#2f9fc4');
    box('3', 426, 4, '#e6a817');
    box('4', 426, 98, '#e6a817');
    box('5', 526, middle, '#e8743a');
    box('6', 626, middle, '#e2557f');
    box('7', 726, middle, '#9a5fd0');

    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const object = new Mesh(
      new PlaneGeometry(width, (width * canvas.height) / canvas.width).rotateX(-Math.PI / 2),
      toon({ map, transparent: true, depthWrite: false }),
    );
    object.position.set(x, 0.002, z);
    return { object };
  };
