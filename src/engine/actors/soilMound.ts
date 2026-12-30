import { Color, Group, IcosahedronGeometry, Mesh, Shape, ShapeGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU } from '@/core/math';
import { createRandom } from '@/core/random';
import { bare, cartoonInstances, paint, placed } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { toon } from '../render/toon';

const LAYERS = [
  { color: '#5d3626', scale: 1.05, y: 0.008 },
  { color: '#a5684a', scale: 1, y: 0.012 },
  { color: '#8c5239', scale: 0.86, y: 0.016 },
];

/** As camadas de terra em uma peça só, igual para todas as plantas. */
function createLayers() {
  const outline = new Shape();
  for (let i = 0; i <= 72; i++) {
    const angle = (i / 72) * TAU;
    const radius = 0.7 + 0.035 * Math.sin(angle * 5) + 0.028 * Math.sin(angle * 9 + 1);
    const point = [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
    if (i) outline.lineTo(...point);
    else outline.moveTo(...point);
  }
  const disc = new ShapeGeometry(outline).rotateX(-Math.PI / 2);
  return mergeGeometries(
    LAYERS.map(({ color, scale, y }) => {
      const tone = new Color(color);
      return paint(disc.clone().scale(scale, 1, scale).translate(0, y, 0), (out) => out.copy(tone));
    }),
  );
}

const layersGeometry = createLayers();
const layersMaterial = toon({ vertexColors: true });
const lumpMaterial = toon({ color: '#a5684a' });

/** Terra fofa embaixo da planta. */
export function createSoilMound(seed: number) {
  const random = createRandom(seed);
  const mound = new Group();
  const layers = new Mesh(layersGeometry, layersMaterial);
  layers.receiveShadow = true;
  mound.add(layers);
  const lumps = Array.from({ length: 22 }, () => {
    const angle = random.range(0, TAU);
    const radius = random.range(0.56, 0.76);
    return placed(Math.cos(angle) * radius, 0.018, Math.sin(angle) * radius, {
      rotateY: random.range(0, 6),
      scale: random.range(0.022, 0.05),
    });
  });
  mound.add(
    cartoonInstances(bare(new IcosahedronGeometry(1, 1)), lumpMaterial, lumps, { ink: THIN_INK }),
  );
  return mound;
}
