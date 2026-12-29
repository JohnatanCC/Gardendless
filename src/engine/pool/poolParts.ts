import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TAU } from '@/core/math';
import type { Random } from '@/core/random';
import { gridDepth, gridWidth } from '@/domain/grid';
import type { Cell } from '@/domain/types';
import { bare, cartoonInstances, cartoonMesh, withSmoothNormals } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { toon } from '../render/toon';
import type { PoolShape } from './PoolShape';

/** Folga entre a borda do quadrado e a parede de azulejo. */
export const WALL_INSET = 0.09;
const FLOOR = -0.62;
const RIM_TOP = 0.06;

function tileTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#2f9fc4';
  pen.fillRect(0, 0, 256, 256);
  ['#6fd3e6', '#5cc7de', '#7fdcea', '#55bfd9'].forEach((color, i) => {
    const x = (i >> 1) * 128;
    const y = (i & 1) * 128;
    pen.fillStyle = color;
    pen.beginPath();
    pen.roundRect(x + 6, y + 6, 116, 116, 16);
    pen.fill();
    pen.fillStyle = 'rgba(255,255,255,.28)';
    pen.beginPath();
    pen.roundRect(x + 16, y + 16, 60, 14, 7);
    pen.fill();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Fundo e paredes de azulejo. */
export function createBasin(shape: PoolShape) {
  const { grid } = shape;
  const tiles = tileTexture();
  const group = new Group();

  const floor = new ShapeGeometry(shape.surfaces(WALL_INSET));
  const positions = floor.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    floor.attributes.uv.setXY(
      i,
      ((positions.getX(i) + gridWidth(grid) / 2) / grid.tile) * 2,
      ((positions.getY(i) + gridDepth(grid) / 2) / grid.tile) * 2,
    );
  }
  floor.rotateX(-Math.PI / 2).translate(0, FLOOR, 0);
  group.add(new Mesh(floor, toon({ map: tiles })));

  const points: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const height = ((RIM_TOP - FLOOR) / grid.tile) * 2;
  for (const loop of shape.loops) {
    const path = shape.path(loop, WALL_INSET);
    path.forEach(([x0, z0], i) => {
      const [x1, z1] = path[(i + 1) % path.length];
      const [nx, nz] = loop[i].normal;
      const length = (Math.hypot(x1 - x0, z1 - z0) / grid.tile) * 2;
      const corners = {
        a: [x0, RIM_TOP, z0, 0, height],
        b: [x1, RIM_TOP, z1, length, height],
        c: [x0, FLOOR, z0, 0, 0],
        d: [x1, FLOOR, z1, length, 0],
      };
      for (const name of ['a', 'c', 'd', 'a', 'd', 'b'] as const) {
        const [x, y, z, u, v] = corners[name];
        points.push(x, y, z);
        uvs.push(u, v);
        normals.push(nx, 0, nz);
      }
    });
  }
  const walls = new BufferGeometry();
  walls.setAttribute('position', new Float32BufferAttribute(points, 3));
  walls.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  walls.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  group.add(new Mesh(walls, toon({ map: tiles, side: DoubleSide, color: '#d3ecf2' })));

  group.children.forEach((mesh) => (mesh.receiveShadow = true));
  return group;
}

/** Borda de pedra clara, bloco a bloco. */
export function createRim(shape: PoolShape, random: Random) {
  const width = 0.17;
  const blockLength = 0.3;
  const block = bare(new RoundedBoxGeometry(blockLength, 0.17, width, 3, 0.035));
  const palette = ['#fbf6e8', '#f1ead8', '#f7f1e4', '#e9e6da'].map((color) => new Color(color));
  const up = new Vector3(0, 1, 0);
  const matrices: Matrix4[] = [];
  const colors: Color[] = [];

  const put = (x: number, z: number, angle: number, length: number) => {
    matrices.push(
      new Matrix4().compose(
        new Vector3(x, 0.022 + random.range(-0.004, 0.004), z),
        new Quaternion().setFromAxisAngle(up, angle),
        new Vector3(length / blockLength, 1, 1),
      ),
    );
    colors.push(random.pick(palette));
  };

  for (const loop of shape.loops) {
    const path = shape.path(loop, width / 2);
    path.forEach(([x0, z0], i) => {
      const [x1, z1] = path[(i + 1) % path.length];
      const distance = Math.hypot(x1 - x0, z1 - z0);
      const dx = (x1 - x0) / distance;
      const dz = (z1 - z0) / distance;
      put(x0, z0, 0, width - 0.008);
      const straight = distance - width;
      const count = Math.max(1, Math.round(straight / 0.31));
      const step = straight / count;
      for (let k = 0; k < count; k++) {
        const at = width / 2 + step * (k + 0.5);
        put(x0 + dx * at, z0 + dz * at, Math.abs(dx) > 0.5 ? 0 : Math.PI / 2, step - 0.012);
      }
    });
  }
  return cartoonInstances(block, toon(), matrices, { colors, ink: THIN_INK });
}

export interface Lily {
  object: Group;
  x: number;
  z: number;
  phase: number;
  spin: number;
}

function lilyPadGeometry() {
  const outline = new Shape();
  outline.moveTo(0.02, 0);
  for (let i = 0; i <= 40; i++) {
    const angle = 0.22 + (i / 40) * (TAU - 0.44);
    const radius = 1 + 0.02 * Math.sin(angle * 7);
    outline.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  outline.closePath();
  const pad = new ExtrudeGeometry(outline, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    bevelSegments: 2,
    curveSegments: 4,
  });
  pad.rotateX(-Math.PI / 2).deleteAttribute('uv');
  return withSmoothNormals(pad);
}

function lilyVeinsGeometry() {
  const points: number[] = [];
  const y = 0.156;
  const width = 0.032;
  for (let i = 0; i < 7; i++) {
    const angle = 0.62 + (i * (TAU - 1.24)) / 6;
    const c = Math.cos(angle);
    const s = -Math.sin(angle);
    const tip = [c * 0.82, y, s * 0.82];
    points.push(0, y, 0, ...tip, c * 0.4 + s * width, y, s * 0.4 - c * width);
    points.push(0, y, 0, c * 0.4 - s * width, y, s * 0.4 + c * width, ...tip);
  }
  const veins = new BufferGeometry();
  veins.setAttribute('position', new Float32BufferAttribute(points, 3));
  return veins;
}

function createLilyFlower() {
  const petal = new SphereGeometry(1, 10, 8).scale(0.17, 0.09, 0.36).translate(0, 0, 0.3);
  petal.rotateX(-0.62).deleteAttribute('uv');
  withSmoothNormals(petal);
  const flower = new Group();
  const layers = [
    { count: 7, size: 1, y: 0.2, color: '#ff8fb6' },
    { count: 5, size: 0.72, y: 0.3, color: '#ffb9d0' },
  ];
  for (const { count, size, y, color } of layers) {
    const material = toon({ color });
    for (let i = 0; i < count; i++) {
      const holder = new Group().add(new Mesh(petal, material), new Mesh(petal, THIN_INK));
      holder.rotation.y = (i / count) * TAU + size;
      holder.scale.setScalar(size * 1.25);
      holder.position.y = y;
      flower.add(holder);
    }
  }
  const center = new Mesh(new SphereGeometry(0.15, 12, 8), toon({ color: '#ffd75e' }));
  center.position.y = 0.5;
  flower.add(center);
  flower.position.x = -0.05;
  return flower;
}

/** Vitórias-régias, postas no primeiro par de quadrados ligados da esquerda para a direita. */
export function createLilies(shape: PoolShape, random: Random): Lily[] {
  const cells = [...shape.cells].sort((a, b) => a.col - b.col || a.row - b.row);
  const pair = cells.find(({ col, row }) => shape.has(col + 1, row));
  const spots: {
    cell: Cell;
    dx: number;
    dz: number;
    size: number;
    color: string;
    flower?: true;
  }[] = pair
    ? [
        { cell: pair, dx: 0.65, dz: 0.33, size: 0.13, color: '#63bf57' },
        { cell: pair, dx: 0.47, dz: 0.41, size: 0.075, color: '#79cf62' },
        { cell: pair, dx: 0.66, dz: -0.31, size: 0.14, color: '#5bb655', flower: true },
      ]
    : cells.slice(0, 1).map((cell) => ({ cell, dx: 0.36, dz: 0.37, size: 0.09, color: '#63bf57' }));
  if (!spots.length) return [];

  const pad = lilyPadGeometry();
  const veins = lilyVeinsGeometry();
  const veinColor = new MeshBasicMaterial({ color: '#3f9446', side: DoubleSide });
  return spots.map(({ cell, dx, dz, size, color, flower }) => {
    const object = cartoonMesh(pad, toon({ color }), { ink: THIN_INK });
    object.add(new Mesh(veins, veinColor));
    if (flower) object.add(createLilyFlower());
    object.scale.setScalar(size);
    object.rotation.y = random.range(0, 6);
    return {
      object,
      x: shape.cornerX(cell.col + 0.5) + dx,
      z: shape.cornerZ(cell.row + 0.5) + dz,
      phase: random.range(0, 6),
      spin: random.range(-0.05, 0.05),
    };
  });
}
