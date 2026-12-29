import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Shape,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import { cartoonInstances, cartoonMesh, placed } from '../render/cartoonMesh';
import { INK, THIN_INK } from '../render/ink';
import { toon } from '../render/toon';
import type { SceneryBuilder } from './types';

/** Cerca de ripas, de um lado ao outro. */
export const fence =
  ({ z, halfWidth }: { z: number; halfWidth: number }): SceneryBuilder =>
  ({ random }) => {
    const width = 0.115;
    const height = 1.12;
    const outline = new Shape();
    outline.moveTo(-width, 0);
    outline.lineTo(width, 0).lineTo(width, height - 0.16);
    outline.quadraticCurveTo(width, height - 0.05, 0, height);
    outline.quadraticCurveTo(-width, height - 0.05, -width, height - 0.16);
    outline.closePath();
    const picket = new ExtrudeGeometry(outline, {
      depth: 0.05,
      bevelEnabled: false,
      curveSegments: 6,
    });
    picket.deleteAttribute('uv');

    const matrices: Matrix4[] = [];
    const colors: Color[] = [];
    const cream = new Color('#fff4dc');
    const sand = new Color('#f3e0bd');
    for (let x = -halfWidth; x <= halfWidth; x += 0.335) {
      matrices.push(
        placed(x + random.range(-0.012, 0.012), -0.02, z, {
          rotateY: random.range(-0.03, 0.03),
          rotateZ: random.range(-0.028, 0.028),
          scaleY: random.range(0.95, 1.05),
        }),
      );
      colors.push(cream.clone().lerp(sand, random.next() * 0.8));
    }
    const rail = new BoxGeometry(halfWidth * 2 + 1, 0.1, 0.06);
    rail.deleteAttribute('uv');
    return {
      object: new Group().add(
        cartoonInstances(picket, toon(), matrices, { colors }),
        cartoonInstances(rail, toon({ color: '#ead5ae' }), [
          placed(0, 0.34, z - 0.06),
          placed(0, 0.8, z - 0.06),
        ]),
      ),
    };
  };

interface PartOptions {
  at?: readonly [number, number, number];
  tilt?: number;
  ink?: Material | null;
}

/** Casinha de ferramentas. */
export const toolShed =
  (place: { x: number; z: number; turn: number; size: number }): SceneryBuilder =>
  () => {
    const object = new Group();
    const part = (
      geometry: BufferGeometry,
      color: string,
      { at = [0, 0, 0], tilt = 0, ink = INK }: PartOptions = {},
    ) => {
      const mesh = cartoonMesh(geometry, toon({ color }), { ink });
      mesh.position.set(...at);
      mesh.rotation.z = tilt;
      object.add(mesh);
    };
    const width = 2.5;
    const height = 1.9;
    const depth = 2;
    const front = depth / 2;

    const outline = new Shape();
    outline.moveTo(-width / 2, 0);
    outline
      .lineTo(width / 2, 0)
      .lineTo(width / 2, height)
      .lineTo(0, height + 1.05);
    outline.lineTo(-width / 2, height).closePath();
    const walls = new ExtrudeGeometry(outline, { depth, bevelEnabled: false });
    part(walls.translate(0, 0, -front), '#f2b36b');
    for (let i = 0; i < 5; i++) {
      const x = -1 + i * 0.5;
      const plank = height + 0.95 - Math.abs(x) * 0.8;
      part(new BoxGeometry(0.028, plank, 0.02), '#c98347', {
        at: [x, plank / 2, front + 0.01],
        ink: null,
      });
    }
    for (const side of [-1, 1]) {
      part(new BoxGeometry(1.86, 0.15, depth + 0.5), '#e0604c', {
        at: [side * 0.72, height + 0.52, 0],
        tilt: -side * 0.7,
      });
      for (let i = 0; i < 3; i++) {
        const along = 0.32 + i * 0.42;
        part(new BoxGeometry(0.05, 0.06, depth + 0.52), '#b8423a', {
          at: [side * along, height + 0.98 - along * 0.842, 0],
          tilt: -side * 0.7,
          ink: null,
        });
      }
    }

    const thin = { ink: THIN_INK };
    part(new BoxGeometry(0.9, 1.45, 0.08), '#8a5434', { at: [-0.35, 0.72, front + 0.04] });
    for (const y of [0.42, 1.08]) {
      part(new BoxGeometry(0.74, 0.09, 0.05), '#c98347', { at: [-0.35, y, front + 0.1], ...thin });
    }
    part(new SphereGeometry(0.05, 12, 8), '#ffd75e', { at: [-0.04, 0.76, front + 0.12], ...thin });
    const disc = (radius: number, thickness: number) =>
      new CylinderGeometry(radius, radius, thickness, 24).rotateX(Math.PI / 2);
    part(disc(0.27, 0.08), '#fff3d8', { at: [0.68, 1.3, front + 0.03] });
    part(disc(0.19, 0.1), '#7fd3e0', { at: [0.68, 1.3, front + 0.04], ...thin });

    object.position.set(place.x, 0, place.z);
    object.rotation.y = place.turn;
    object.scale.setScalar(place.size);
    return { object };
  };
