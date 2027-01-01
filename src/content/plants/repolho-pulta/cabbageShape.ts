import { Group, Mesh, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bare, paint, withSmoothNormals } from '@/engine/render/cartoonMesh';
import { PLANT_PROP_INK } from '@/engine/render/ink';
import { characterToon } from '@/engine/render/toon';
import { CABBAGE_RADIUS } from './measurements';

/** Verdes do repolho, dos mais claros para os mais escuros. */
export const CABBAGE_COLORS = ['#bff098', '#57d75f', '#35c145', '#2fae49'];
const [LEAF, LIGHT, , DARK] = CABBAGE_COLORS;

/** Folha que abraça a bola a partir do topo, com a borda ondulada e um pouco solta. */
function leaf(reach: number, waves: number, turn: number) {
  const geometry = new SphereGeometry(1, 40, 10);
  const { position } = geometry.attributes;
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const around = Math.atan2(point.z, point.x);
    // metade da esfera é o lado de fora da folha, e a outra metade volta por dentro
    const down = Math.acos(point.y) / Math.PI;
    const along = down < 0.6 ? down / 0.6 : (1 - down) / 0.4;
    const angle = along * (reach + 0.13 * Math.sin(around * waves));
    const radius = (down < 0.6 ? 1.06 : 0.98) + 0.05 * along ** 3;
    point
      .set(Math.sin(angle) * Math.cos(around), Math.cos(angle), Math.sin(angle) * Math.sin(around))
      .multiplyScalar(radius);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return paint(bare(geometry.rotateZ(turn)), (brush) => brush.set(LEAF));
}

function head() {
  return paint(bare(new SphereGeometry(1, 32, 20)), (brush, x, _y, z) =>
    brush.set(Math.sin(Math.atan2(z, x) * 5) > 0 ? LIGHT : DARK),
  );
}

let shape: BufferGeometry | null = null;
const PAINT = characterToon({ vertexColors: true });

/** O repolho inteiro, para voar. O da concha faz parte do modelo da planta. */
export function createCabbage() {
  shape ??= withSmoothNormals(mergeGeometries([head(), leaf(1.15, 5, 0.5), leaf(0.85, 4, -2.3)]));
  const solid = new Mesh(shape, PAINT);
  const cabbage = new Group().add(solid, new Mesh(shape, PLANT_PROP_INK));
  cabbage.scale.setScalar(CABBAGE_RADIUS);
  return cabbage;
}
