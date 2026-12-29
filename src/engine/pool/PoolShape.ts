import { DataTexture, LinearFilter, Path, RedFormat, Shape, Vector2 } from 'three';
import { gridDepth, gridWidth } from '@/domain/grid';
import type { Cell, Grid } from '@/domain/types';
import { traceOutline, type Loop } from './outline';

/** Maior distância até a borda guardada na textura, em unidades do mundo. */
export const EDGE_REACH = 0.8;
const EDGE_DETAIL = 26;

const signedArea = (points: [number, number][]) =>
  points.reduce((sum, [x, z], i) => {
    const [nextX, nextZ] = points[(i + 1) % points.length];
    return sum + x * nextZ - nextX * z;
  }, 0);

function isPointInside(point: Vector2, polygon: Vector2[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    const crosses = a.y > point.y !== b.y > point.y;
    if (crosses && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** A geometria da piscina em medidas do mundo, a partir da lista de quadrados de água. */
export class PoolShape {
  readonly loops: Loop[];
  private readonly wet: Set<string>;

  constructor(
    readonly grid: Grid,
    readonly cells: readonly Cell[],
  ) {
    this.loops = traceOutline(cells);
    this.wet = new Set(cells.map(({ col, row }) => `${col},${row}`));
  }

  cornerX = (col: number) => -gridWidth(this.grid) / 2 + col * this.grid.tile;
  cornerZ = (row: number) => -gridDepth(this.grid) / 2 + row * this.grid.tile;

  has = (col: number, row: number) => this.wet.has(`${col},${row}`);

  contains = (x: number, z: number) =>
    this.has(
      Math.floor((x + gridWidth(this.grid) / 2) / this.grid.tile),
      Math.floor((z + gridDepth(this.grid) / 2) / this.grid.tile),
    );

  /** Pontos de uma volta, afastados `inset` da borda para dentro da água. */
  path(loop: Loop, inset: number): [number, number][] {
    return loop.map((edge, i) => {
      const previous = loop[(i + loop.length - 1) % loop.length];
      return [
        this.cornerX(edge.from[0]) + inset * (edge.normal[0] + previous.normal[0]),
        this.cornerZ(edge.from[1]) + inset * (edge.normal[1] + previous.normal[1]),
      ];
    });
  }

  /** Buracos para recortar o chão onde há piscina. */
  holes = (inset: number) => this.outer.map((loop) => new Path(this.flat(loop, inset)));

  /** Superfície da água, já com as ilhas recortadas. */
  surfaces(inset: number) {
    return this.outer.map((loop) => {
      const shape = new Shape(this.flat(loop, inset));
      const border = this.flat(loop, 0);
      for (const island of this.islands) {
        if (isPointInside(this.flat(island, -0.2)[0], border)) {
          shape.holes.push(new Path(this.flat(island, inset)));
        }
      }
      return shape;
    });
  }

  /** Textura com a distância de cada ponto até a borda: é ela que desenha a espuma. */
  edgeDistanceTexture() {
    const { cols, rows, tile } = this.grid;
    const width = cols * EDGE_DETAIL;
    const height = rows * EDGE_DETAIL;
    const pixels = new Uint8Array(width * height);
    const segments = this.loops
      .flat()
      .map(({ from, to }) => [
        this.cornerX(from[0]),
        this.cornerZ(from[1]),
        this.cornerX(to[0]),
        this.cornerZ(to[1]),
      ]);
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        if (!this.has(Math.floor(i / EDGE_DETAIL), Math.floor(j / EDGE_DETAIL))) continue;
        const x = this.cornerX(0) + ((i + 0.5) / EDGE_DETAIL) * tile;
        const z = this.cornerZ(0) + ((j + 0.5) / EDGE_DETAIL) * tile;
        let distance = EDGE_REACH;
        for (const [ax, az, bx, bz] of segments) {
          const length2 = (bx - ax) ** 2 + (bz - az) ** 2;
          const k = Math.max(
            0,
            Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length2),
          );
          distance = Math.min(distance, Math.hypot(x - ax - (bx - ax) * k, z - az - (bz - az) * k));
        }
        pixels[j * width + i] = (distance / EDGE_REACH) * 255;
      }
    }
    const texture = new DataTexture(pixels, width, height, RedFormat);
    texture.unpackAlignment = 1;
    texture.minFilter = texture.magFilter = LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  private get outer() {
    return this.loops.filter((loop) => signedArea(this.path(loop, 0)) > 0);
  }

  private get islands() {
    return this.loops.filter((loop) => signedArea(this.path(loop, 0)) < 0);
  }

  /** Mesmos pontos, no plano XY que o Three.js usa para formas. */
  private flat = (loop: Loop, inset: number) =>
    this.path(loop, inset).map(([x, z]) => new Vector2(x, -z));
}
