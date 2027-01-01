import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU } from '@/core/math';
import type { Random } from '@/core/random';
import { gridDepth, gridWidth } from '@/domain/grid';
import type { Grid } from '@/domain/types';
import { withCloudShadow, withPlantClearing, withWind } from '../render/atmosphere';
import { bare, cartoonInstances, placed, rounded } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { toon } from '../render/toon';
import type { SceneryBuilder } from './types';

/** Folga entre o buraco no chão e a borda da piscina, para não aparecer fresta. */
const POOL_INSET = 0.07;

/** Chão que vai até o horizonte. */
export const ground =
  (color: string): SceneryBuilder =>
  ({ pool, time }) => {
    const shape = new Shape();
    shape.absarc(0, 0, 60, 0, TAU);
    shape.holes.push(...pool.holes(POOL_INSET));
    const object = new Mesh(
      new ShapeGeometry(shape, 48).rotateX(-Math.PI / 2),
      withCloudShadow(toon({ color }), time),
    );
    object.position.y = -0.03;
    return { object };
  };

interface LawnLook {
  /** Cor do quadrado e das duas pinceladas de grama, no claro e no escuro. */
  light: readonly [square: string, ...strokes: string[]];
  dark: readonly [square: string, ...strokes: string[]];
  /** Pinceladas por quadrado. */
  strokes: number;
  /** Trevos, pedrinhas e flores pintados, e a borda dos quadrados desfiada. */
  details?: boolean;
}

const GARDEN_LAWN: LawnLook = {
  light: ['#aedd57', '#9bd04c', '#b7e264'],
  dark: ['#82c03f', '#7ebd3f', '#98d251'],
  strokes: 34,
};

/** Folhinhas que passam da borda, para os quadrados não parecerem azulejo. */
function frayEdges(pen: CanvasRenderingContext2D, grid: Grid, tile: number, random: Random) {
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      if ((row + col) % 2 === 0) continue;
      for (let i = 0; i < 64; i++) {
        const along = random.next() * tile;
        const reach = random.range(0.015, 0.055) * tile;
        const half = random.range(0.012, 0.03) * tile;
        const [x, y] = [col * tile, row * tile];
        const side = i % 4;
        pen.beginPath();
        if (side < 2) {
          const edge = side ? y + tile - 1 : y + 1;
          pen.moveTo(x + along - half, edge);
          pen.lineTo(x + along, edge + (side ? reach : -reach));
          pen.lineTo(x + along + half, edge);
        } else {
          const edge = side === 3 ? x + tile - 1 : x + 1;
          pen.moveTo(edge, y + along - half);
          pen.lineTo(edge + (side === 3 ? reach : -reach), y + along);
          pen.lineTo(edge, y + along + half);
        }
        pen.fill();
      }
    }
  }
}

function paintDetails(pen: CanvasRenderingContext2D, grid: Grid, tile: number, random: Random) {
  const dot = (x: number, y: number, radius: number, color: string) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x, y, radius * tile, 0, TAU);
    pen.fill();
  };
  for (let i = 0; i < grid.cols * grid.rows * 1.5; i++) {
    const x = random.range(0.15, grid.cols - 0.15) * tile;
    const y = random.range(0.15, grid.rows - 0.15) * tile;
    const kind = random.next();
    if (kind < 0.6) {
      for (let k = 0; k < 3; k++) {
        const angle = (k / 3) * TAU + x;
        dot(x + Math.cos(angle) * 0.03 * tile, y + Math.sin(angle) * 0.03 * tile, 0.028, '#4fa85c');
      }
    } else if (kind < 0.8) {
      for (let k = 0; k < 6; k++) {
        const angle = (k / 6) * TAU;
        dot(
          x + Math.cos(angle) * 0.045 * tile,
          y + Math.sin(angle) * 0.045 * tile,
          0.03,
          '#fdf3b4',
        );
      }
      dot(x, y, 0.032, '#f6b93b');
    } else {
      dot(x, y, 0.055, '#5f9c62');
      dot(x - 0.012 * tile, y - 0.018 * tile, 0.04, '#8dba84');
    }
  }
}

function lawnTexture(grid: Grid, random: Random, lowDetail: boolean, look: LawnLook) {
  const scale = lowDetail ? 110 : 180;
  const tile = grid.tile * scale;
  const canvas = document.createElement('canvas');
  canvas.width = gridWidth(grid) * scale;
  canvas.height = gridDepth(grid) * scale;
  const pen = canvas.getContext('2d')!;
  pen.lineCap = 'round';
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const light = (row + col) % 2 === 1;
      const [square, ...strokes] = light ? look.light : look.dark;
      pen.fillStyle = square;
      pen.fillRect(col * tile, row * tile, tile + 1, tile + 1);
      for (let i = 0; i < look.strokes; i++) {
        const x = (col + random.range(0.05, 0.95)) * tile;
        const y = (row + random.range(0.08, 0.92)) * tile;
        const length = random.range(0.05, 0.13) * tile;
        pen.strokeStyle = strokes[i % 2];
        pen.lineWidth = (random.range(2, 5) * scale) / 180;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.quadraticCurveTo(
          x + length * 0.2,
          y - length * 0.6,
          x + length * random.range(-0.4, 0.5),
          y - length,
        );
        pen.stroke();
      }
    }
  }
  if (look.details) {
    pen.fillStyle = look.light[0];
    frayEdges(pen, grid, tile, random);
    paintDetails(pen, grid, tile, random);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** O gramado quadriculado onde se planta. */
export const lawn =
  (look: LawnLook): SceneryBuilder =>
  ({ grid, pool, random, time, lowDetail }) => {
    const width = gridWidth(grid);
    const depth = gridDepth(grid);
    const x = width / 2;
    const y = depth / 2;
    const corner = 0.22;
    const shape = new Shape();
    shape.moveTo(-x + corner, -y);
    shape.lineTo(x - corner, -y).quadraticCurveTo(x, -y, x, -y + corner);
    shape.lineTo(x, y - corner).quadraticCurveTo(x, y, x - corner, y);
    shape.lineTo(-x + corner, y).quadraticCurveTo(-x, y, -x, y - corner);
    shape.lineTo(-x, -y + corner).quadraticCurveTo(-x, -y, -x + corner, -y);
    shape.holes.push(...pool.holes(POOL_INSET));

    const geometry = new ShapeGeometry(shape, 8);
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      geometry.attributes.uv.setXY(i, (points.getX(i) + x) / width, (points.getY(i) + y) / depth);
    }
    const object = new Mesh(
      geometry.rotateX(-Math.PI / 2),
      withCloudShadow(toon({ map: lawnTexture(grid, random, lowDetail, look) }), time),
    );
    object.position.y = 0.004;
    return { object };
  };

export const checkeredLawn = lawn(GARDEN_LAWN);

/** Pedras em volta do gramado. */
export const stoneBorder: SceneryBuilder = ({ grid, random }) => {
  const x0 = gridWidth(grid) / 2;
  const z0 = gridDepth(grid) / 2;
  const palette = ['#d9d2bd', '#c9c4b4', '#e4dcc6', '#bfc0b0'].map((color) => new Color(color));

  const stone = bare(new IcosahedronGeometry(1, 2));
  const points = stone.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
    const lumpy = 1 + 0.09 * Math.sin(x * 3.1 + y * 2) + 0.07 * Math.cos(z * 4 + x);
    points.setXYZ(
      i,
      Math.sign(x) * Math.abs(x) ** 0.8 * lumpy,
      y * 0.62 * lumpy,
      Math.sign(z) * Math.abs(z) ** 0.8 * lumpy,
    );
  }

  const matrices: Matrix4[] = [];
  const colors: Color[] = [];
  const put = (x: number, z: number) => {
    matrices.push(
      placed(x, 0.02, z, { rotateY: random.range(0, TAU), scale: random.range(0.135, 0.18) }),
    );
    colors.push(random.pick(palette));
  };
  const step = 0.315;
  const wobble = () => random.range(-0.02, 0.02);
  for (let x = -x0 - 0.12; x <= x0 + 0.15; x += step) {
    put(x + wobble(), -z0 - 0.17);
    put(x + wobble(), z0 + 0.17);
  }
  for (let z = -z0 + 0.12; z < z0; z += step) {
    put(-x0 - 0.17, z);
    put(x0 + 0.17, z);
  }
  return { object: cartoonInstances(rounded(stone), toon(), matrices, { colors, ink: THIN_INK }) };
};

/**
 * Tufo de cinco folhinhas, com a base em y = 0. São milhares de cópias, então os vértices
 * repetidos são juntados. Sem normais: o shader da grama usa a do chão.
 */
function tuftGeometry() {
  const blades = [
    { height: 1, lean: 0 },
    { height: 0.78, lean: 0.42 },
    { height: 0.7, lean: -0.42 },
    { height: 0.6, lean: 0.25 },
    { height: 0.85, lean: -0.2 },
  ];
  const width = 0.13;
  const profile = [
    [0, width],
    [0.45, width * 0.92],
    [0.8, width * 0.5],
  ];
  const tuft = mergeGeometries(
    blades.map(({ height, lean }, i) => {
      const points: number[] = [];
      const colors: number[] = [];
      const at = (up: number, side: number) => [side + lean * up * up, height * up, 0];
      const triangle = (...corners: number[][]) =>
        corners.forEach((corner) => {
          const shade = 0.8 + 0.32 * (corner[1] / height);
          points.push(...corner);
          colors.push(shade, shade, shade);
        });
      for (let k = 0; k < 2; k++) {
        const [a, wa] = profile[k];
        const [b, wb] = profile[k + 1];
        triangle(at(a, -wa), at(a, wa), at(b, wb));
        triangle(at(a, -wa), at(b, wb), at(b, -wb));
      }
      triangle(at(0.8, -width * 0.5), at(0.8, width * 0.5), at(1, 0));
      const blade = new BufferGeometry();
      blade.setAttribute('position', new Float32BufferAttribute(points, 3));
      blade.setAttribute('color', new Float32BufferAttribute(colors, 3));
      const spread = i ? 0.12 : 0;
      return blade
        .rotateY(i * 1.256 + 0.3)
        .translate(Math.cos(i * 1.256) * spread, 0, Math.sin(i * 1.256) * spread);
    }),
  );
  return mergeVertices(tuft);
}

/** Milhares de tufos balançando: curtos no gramado, altos em volta. `tufts` são os curtos; no celular, a metade. */
export const grassy =
  ({ tufts }: { tufts: number }): SceneryBuilder =>
  ({ grid, pool, planted, random, time, lowDetail }) => {
    const x0 = gridWidth(grid) / 2;
    const z0 = gridDepth(grid) / 2;
    const tuft = tuftGeometry();
    const material = (strength: number) =>
      withCloudShadow(
        withPlantClearing(
          withWind(toon({ vertexColors: true, side: DoubleSide }), time, strength),
          planted,
        ),
        time,
      );

    const light = new Color('#bfe75f');
    const dark = new Color('#86c742');
    const highlight = new Color('#dcf47f');
    const short: Matrix4[] = [];
    const shortColors: Color[] = [];
    for (let i = 0; i < (lowDetail ? tufts / 2 : tufts); i++) {
      const x = random.range(-x0 + 0.05, x0 - 0.05);
      const z = random.range(-z0 + 0.05, z0 - 0.05);
      if (pool.contains(x, z)) continue;
      const isLight = (Math.floor((x + x0) / grid.tile) + Math.floor((z + z0) / grid.tile)) % 2;
      shortColors.push(
        (isLight ? light : dark)
          .clone()
          .lerp(highlight, random.next() * 0.16)
          .multiplyScalar(random.range(0.95, 1.04)),
      );
      short.push(
        placed(x, 0, z, { rotateY: random.range(0, TAU), scale: random.range(0.082, 0.128) }),
      );
    }

    const tallDark = new Color('#6fb545');
    const tallLight = new Color('#93d054');
    const tall: Matrix4[] = [];
    const tallColors: Color[] = [];
    for (let i = 0; i < (lowDetail ? 1600 : 3600); i++) {
      const x = random.range(-13, 13);
      const z = random.range(-6.2, 6.2);
      const onLawn = Math.abs(x) < x0 + 0.28 && Math.abs(z) < z0 + 0.28;
      const onFlowerBed = z < -3.45 && z > -4.05 && Math.abs(x) < 9;
      if (onLawn || onFlowerBed) continue;
      tallColors.push(tallDark.clone().lerp(tallLight, random.next()));
      tall.push(
        placed(x, -0.03, z, { rotateY: random.range(0, TAU), scale: random.range(0.11, 0.24) }),
      );
    }

    const flat = { ink: null };
    return {
      object: new Group().add(
        cartoonInstances(tuft, material(0.22), short, { ...flat, colors: shortColors }),
        cartoonInstances(tuft.clone(), material(0.26), tall, { ...flat, colors: tallColors }),
      ),
    };
  };

export const grass = grassy({ tufts: 14000 });
