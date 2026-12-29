import {
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  SphereGeometry,
  Vector2,
  type BufferGeometry,
  type InstancedMesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, smoothstep, TAU } from '@/core/math';
import type { Random } from '@/core/random';
import { withCloudShadow, withWind } from '../render/atmosphere';
import { bare, cartoonInstances, outlineInstances, paint, placed } from '../render/cartoonMesh';
import { createInk } from '../render/ink';
import { toon } from '../render/toon';
import type { SceneryBuilder } from './types';

const WIND = 0.09;
const flat = (geometry: BufferGeometry, color: string) =>
  paint(bare(geometry), (brush) => brush.set(color));
const stem = () => flat(new CylinderGeometry(0.02, 0.024, 1, 6, 4).translate(0, 0.5, 0), '#4f9c45');

function daisy(petals: number, length: number, width: number, color: string, heart: string) {
  const parts = Array.from({ length: petals }, (_, i) =>
    flat(
      new SphereGeometry(1, 10, 6)
        .scale(width, 0.028, length)
        .translate(0, 0, length * 0.95)
        .rotateX(-0.28)
        .rotateY((i / petals) * TAU)
        .rotateX(0.75)
        .translate(0, 1, 0.02),
      color,
    ),
  );
  const center = new SphereGeometry(0.085, 12, 8).scale(1, 0.6, 1).rotateX(0.75);
  return mergeGeometries([stem(), ...parts, flat(center.translate(0, 1.03, 0.06), heart)]);
}

function tulip(color: string, tip: string) {
  const profile = [
    [0, 0],
    [0.11, 0.04],
    [0.15, 0.16],
    [0.12, 0.29],
    [0.15, 0.37],
  ].map(([x, y]) => new Vector2(x, y));
  const cup = bare(new LatheGeometry(profile, 12));
  const points = cup.attributes.position;
  for (let i = 0; i < points.count; i++) {
    if (points.getY(i) <= 0.34) continue;
    const angle = Math.atan2(points.getZ(i), points.getX(i));
    points.setY(i, 0.3 + 0.09 * Math.abs(Math.cos(angle * 1.5)));
  }
  cup.computeVertexNormals();
  const tipColor = new Color(tip);
  paint(cup.translate(0, 0.98, 0), (brush, _x, y) =>
    brush.set(color).lerp(tipColor, smoothstep(y, 1, 1.36)),
  );
  const leaf = (side: number) =>
    flat(
      new SphereGeometry(1, 8, 6)
        .scale(0.05, 0.3, 0.02)
        .rotateZ(side * 0.42)
        .translate(-side * 0.13, 0.27, 0),
      '#5dad4c',
    );
  return mergeGeometries([stem(), cup, leaf(1), leaf(-1)]);
}

const KINDS = () => [
  daisy(8, 0.11, 0.05, '#ffffff', '#ffcf4a'),
  tulip('#ee5a6f', '#ff9aa2'),
  daisy(6, 0.12, 0.07, '#ffb03b', '#a5532e'),
  tulip('#8f6be0', '#c5a8ff'),
  daisy(5, 0.12, 0.08, '#ff8fb6', '#fff0a0'),
];

/** Canteiro de terra no fundo e flores soltas dos lados e na frente do gramado. */
export const flowerBed =
  ({ z, halfWidth }: { z: number; halfWidth: number }): SceneryBuilder =>
  ({ random, time }) => {
    const kinds = KINDS();
    const spots = kinds.map((): Matrix4[] => []);
    const put = (kind: number, x: number, depth: number, size: number, random: Random) =>
      spots[kind].push(placed(x, -0.02, depth, { rotateY: random.range(-0.6, 0.6), scale: size }));

    for (let x = -halfWidth; x <= halfWidth; x += 0.235) {
      // as espécies se agrupam em manchas, em vez de se misturar por igual
      const patch = (Math.sin(x * 1.35) + Math.sin(x * 0.7 + 1.3)) * 0.9 + 2.5;
      const kind = clamp(Math.floor(patch + random.range(-0.55, 0.55)), 0, kinds.length - 1);
      put(
        kind,
        x + random.range(-0.07, 0.07),
        z + random.range(-0.13, 0.13),
        random.range(0.3, 0.47),
        random,
      );
    }
    for (let i = 0; i < 26; i++) {
      const side = random.next() < 0.5 ? -1 : 1;
      const x = side * random.range(halfWidth - 0.1, halfWidth + 0.8);
      put(i % 5, x, random.range(-2.8, 4.4), random.range(0.24, 0.38), random);
    }
    for (let i = 0; i < 16; i++) {
      const x = random.range(-halfWidth, halfWidth);
      put(i % 2 ? 4 : 0, x, random.range(3.75, 4.6), random.range(0.2, 0.3), random);
    }

    const object = new Group();
    const ink = withWind(createInk(0.0022), time, WIND);
    kinds.forEach((flower, i) => {
      const material = withWind(toon({ vertexColors: true, side: DoubleSide }), time, WIND);
      const group = cartoonInstances(flower, material, spots[i], { ink: null });
      group.add(outlineInstances(group.children[0] as InstancedMesh, ink));
      object.add(group);
    });

    const soil = new Mesh(
      new PlaneGeometry(halfWidth * 2 + 0.6, 0.62).rotateX(-Math.PI / 2),
      withCloudShadow(toon({ color: '#94593c' }), time),
    );
    soil.position.set(0, -0.012, z);
    soil.receiveShadow = true;
    object.add(soil);
    return { object };
  };
