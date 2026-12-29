import {
  CapsuleGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
} from 'three';
import { INK_COLOR } from '../render/ink';
import type { SceneryBuilder } from './types';

export interface Butterfly {
  color: string;
  /** Meio do passeio dela. */
  home: readonly [x: number, y: number, z: number];
}

function wingGeometry() {
  const wing = new Shape();
  wing.moveTo(0, 0);
  wing.bezierCurveTo(0.02, 0.09, 0.1, 0.14, 0.15, 0.1);
  wing.bezierCurveTo(0.18, 0.05, 0.12, 0.01, 0.09, 0);
  wing.bezierCurveTo(0.14, -0.03, 0.12, -0.1, 0.07, -0.1);
  wing.bezierCurveTo(0.03, -0.09, 0.01, -0.04, 0, 0);
  return new ShapeGeometry(wing, 8).rotateX(-Math.PI / 2);
}

export const butterflies =
  (list: readonly Butterfly[]): SceneryBuilder =>
  ({ random }) => {
    const object = new Group();
    const wing = wingGeometry();
    const body = new CapsuleGeometry(0.012, 0.09, 4, 8).rotateX(Math.PI / 2);
    const ink = new MeshBasicMaterial({ color: INK_COLOR, side: DoubleSide });

    const flying = list.map(({ color, home }) => {
      const paint = new MeshBasicMaterial({ color, side: DoubleSide });
      const wings = [1, -1].map((side) => {
        const outline = new Mesh(wing, ink);
        outline.scale.set(1.13, 1, 1.13);
        outline.position.x = -0.004;
        const top = new Mesh(wing, paint);
        top.position.set(0.003, 0.004, 0);
        const under = new Mesh(wing, paint);
        under.position.set(0.003, -0.004, 0);
        const pivot = new Group().add(outline, top, under);
        pivot.scale.x = side;
        return pivot;
      });
      const butterfly = new Group().add(...wings, new Mesh(body, ink));
      butterfly.scale.setScalar(1.15);
      butterfly.rotation.order = 'YXZ';
      object.add(butterfly);
      return { butterfly, wings, home, phase: random.range(0, 9) };
    });

    return {
      object,
      update({ time }) {
        for (const { butterfly, wings, home, phase } of flying) {
          const path = time * 0.42 + phase;
          butterfly.position.set(
            home[0] + Math.sin(path) * 1.3,
            home[1] + Math.sin(path * 2.7) * 0.18,
            home[2] + Math.sin(path * 1.7) * 0.6,
          );
          butterfly.rotation.x = -0.5;
          butterfly.rotation.y = Math.atan2(Math.cos(path) * 1.3, Math.cos(path * 1.7) * 1.02);
          const flap = Math.sin(time * 15 + phase) * 0.7 + 0.25;
          wings[0].rotation.z = flap;
          wings[1].rotation.z = -flap;
        }
      },
    };
  };
