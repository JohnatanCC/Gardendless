import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { keyframes, smoothstep, TAU } from '@/core/math';
import { dice } from '@/core/random';
import type { GardenWorld } from '../world/GardenWorld';
import { bare, paint, placed, withSmoothNormals } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { characterToon } from '../render/toon';

/** Cores das lascas quando o gelo quebra. */
export const ICE_SHARDS = ['#e9fdff', '#a5ecf7', '#5fd0e4', '#2fa9c8'];
/** Flocos e poeira fria. */
export const FROST = new MeshBasicMaterial({ color: '#d9fbff' });

const ICE = characterToon({ vertexColors: true, transparent: true, opacity: 0.86 });
/** Pedras em volta dos pés: direção em voltas, distância do meio, grossura, altura e quanto se inclina para fora. */
const CRYSTALS = [
  [0.02, 0.78, 0.36, 1.25, 0.3],
  [0.15, 0.82, 0.34, 0.8, 0.34],
  [0.27, 0.72, 0.4, 0.95, 0.24],
  [0.4, 0.84, 0.33, 0.72, 0.36],
  [0.51, 0.76, 0.38, 1.4, 0.26],
  [0.63, 0.74, 0.36, 1.75, 0.16],
  [0.76, 0.66, 0.42, 2.05, 0.1],
  [0.89, 0.74, 0.36, 1.6, 0.18],
] as const;
/** Segundos antes de quebrar em que ele começa a tremer. */
const WARNING = 0.8;

/** Cristais de cinco lados, com a ponta branca de neve. Um raio de 1 serve para qualquer zumbi. */
function iceShape() {
  const pieces = CRYSTALS.map(([turn, out, thick, height, lean]) => {
    const body = height * 0.68;
    const tip = height - body;
    const place = placed(Math.cos(turn * TAU) * out, 0, Math.sin(turn * TAU) * out, {
      rotateY: -turn * TAU,
      rotateZ: -lean,
    });
    const crystal = mergeGeometries([
      bare(new CylinderGeometry(thick, thick * 0.86, body, 5, 1, true).translate(0, body / 2, 0)),
      bare(new ConeGeometry(thick, tip, 5, 1, true).translate(0, body + tip / 2, 0)),
    ]);
    paint(crystal, (color, _x, y) =>
      color.set(y > height * 0.9 ? '#f6ffff' : y > height * 0.4 ? '#9fe9f6' : '#4fbfdc'),
    );
    return crystal.applyMatrix4(place);
  });
  const shape = mergeGeometries(pieces);
  // cada face com a própria luz, como gelo lascado
  shape.computeVertexNormals();
  return withSmoothNormals(shape);
}

let shared: ReturnType<typeof iceShape> | null = null;

/** O gelo se quebra em lascas. `radius` é o do zumbi que estava preso. */
export function shatterIce({ particles, calm }: GardenWorld, at: Vector3, radius: number) {
  for (const height of [0.25, 0.9]) {
    const from = at.clone();
    from.y += height * radius;
    from.z += radius * 0.6;
    particles.burst(from, {
      colors: ICE_SHARDS,
      count: calm ? 2 : 9,
      speed: 1.5,
      lift: 2.3,
      size: 0.05 + 0.07 * radius,
    });
  }
}

/** O gelo que prende um zumbi pelos pés. Cresce de uma vez e treme pouco antes de quebrar. */
export class IceBlock {
  readonly object = new Group();
  private age = 0;

  constructor(private readonly radius: number) {
    const shape = (shared ??= iceShape());
    this.object.add(new Mesh(shape, ICE), new Mesh(shape, THIN_INK));
    this.object.rotation.y = dice.range(-0.25, 0.25);
    this.update(0, Infinity);
  }

  /** `left`: segundos que faltam para quebrar. */
  update(dt: number, left: number) {
    this.age += dt;
    const grown = keyframes(this.age, [0, 0.1, 0.17, 0.26], [0.25, 1.16, 0.95, 1]);
    const tremble = 1 - smoothstep(left, 0, WARNING);
    this.object.scale.setScalar(this.radius * grown);
    this.object.rotation.z = Math.sin(this.age * 70) * 0.035 * tremble;
  }
}
