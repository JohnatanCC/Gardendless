import { Color, Group, Mesh, SphereGeometry, type BufferGeometry } from 'three';
import { smoothstep, TAU } from '@/core/math';
import { bare, paint, withSmoothNormals } from '@/engine/render/cartoonMesh';
import { PLANT_PROP_INK } from '@/engine/render/ink';
import { plantToon } from '@/engine/render/toon';

const LEAF_COUNT = 7;

/** Folhas submersas, que ficam no lugar das raízes quando ela está boiando. */
export function createUnderwaterLeaves() {
  const group = new Group();
  group.position.y = -0.18;
  const deep = new Color('#0a5f63');
  const bright = new Color('#19b89c');
  const material = plantToon({ vertexColors: true });

  const add = (
    geometry: BufferGeometry,
    brightness: (x: number, y: number, z: number) => number,
  ) => {
    const painted = paint(bare(geometry), (color, x, y, z) =>
      color.copy(deep).lerp(bright, brightness(x, y, z)),
    );
    withSmoothNormals(painted);
    const mesh = new Mesh(painted, material);
    mesh.castShadow = true;
    group.add(mesh, new Mesh(painted, PLANT_PROP_INK));
  };

  const bulb = new SphereGeometry(1, 28, 18).scale(0.335, 0.21, 0.325);
  add(bulb.translate(-0.035, 0.245, -0.01), (_x, y) => smoothstep(y, 0.05, 0.36) * 0.75);

  for (let i = 0; i < LEAF_COUNT; i++) {
    const leaf = new SphereGeometry(1, 18, 12).rotateX(Math.PI / 2);
    const points = leaf.attributes.position;
    const length = 0.245 + 0.03 * Math.sin(i * 2.4);
    for (let j = 0; j < points.count; j++) {
      const x = points.getX(j);
      const y = points.getY(j);
      const along = (points.getZ(j) + 1) / 2;
      const radius = Math.max(0.05, Math.hypot(x, y));
      const width =
        0.15 * Math.max(0, Math.sin(Math.PI * Math.min(1, along * 0.84 + 0.16))) ** 0.75;
      const tip = Math.min(1, radius * 3);
      points.setXYZ(
        j,
        (x / radius) * width * tip,
        (y / radius) * Math.min(width, 0.034) * tip +
          0.175 * Math.abs((x / radius) * width) * along -
          0.3 * along ** 3 +
          0.075 * Math.sin(along * Math.PI),
        along * length,
      );
    }
    leaf.computeVertexNormals();
    leaf.translate(0, 0.155, 0.16).rotateY((i / LEAF_COUNT) * TAU + 0.35);
    add(leaf.translate(-0.035, 0, -0.01), (x, _y, z) =>
      smoothstep(Math.hypot(x + 0.035, z + 0.01), 0.22, 0.52),
    );
  }
  group.visible = false;
  return group;
}
