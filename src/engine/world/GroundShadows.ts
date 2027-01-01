import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
} from 'three';
import { TAU } from '@/core/math';

const COLOR = '#0c2a1e';
const OPACITY = 0.34;
/** Fica acima da terra das plantas e abaixo de todo o resto. */
const HEIGHT = 0.024;
const SIDES = 40;
/** Daqui até a borda, a sombra some aos poucos. */
const SOLID = 0.86;

/** Um círculo de raio 1 deitado no chão, com a borda macia feita só com a transparência dos pontos. */
function discGeometry() {
  const points = [0, 0, 0];
  const colors = [1, 1, 1, 1];
  const faces: number[] = [];
  for (let i = 0; i < SIDES; i++) {
    const [x, z] = [Math.cos((i / SIDES) * TAU), Math.sin((i / SIDES) * TAU)];
    points.push(x * SOLID, 0, z * SOLID, x, 0, z);
    colors.push(1, 1, 1, 1, 1, 1, 1, 0);
    const [inner, outer] = [1 + i * 2, 2 + i * 2];
    const next = 1 + ((i + 1) % SIDES) * 2;
    faces.push(0, next, inner, inner, next, outer, next, next + 1, outer);
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(points, 3))
    .setAttribute('color', new Float32BufferAttribute(colors, 4))
    .setIndex(faces);
}

interface ShadowOptions {
  /** Quanto o círculo é achatado, para combinar com quem é visto de frente. */
  flatness?: number;
  /** Quantas sombras cabem ao mesmo tempo. */
  capacity?: number;
}

/**
 * As sombras do jogo: um círculo no chão embaixo de cada planta, zumbi, cortador e tiro. Todas saem em
 * uma chamada de desenho só. A cada quadro a lista recomeça, e quem está em cena chama `cast`.
 */
export class GroundShadows {
  readonly object: InstancedMesh;
  private readonly flatness: number;
  private readonly capacity: number;
  private readonly matrix = new Matrix4();

  constructor(
    private readonly isWater: (x: number, z: number) => boolean,
    { flatness = 1, capacity = 256 }: ShadowOptions = {},
  ) {
    this.flatness = flatness;
    this.capacity = capacity;
    const material = new MeshBasicMaterial({
      color: COLOR,
      opacity: OPACITY,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
    });
    this.object = new InstancedMesh(discGeometry(), material, capacity);
    this.object.frustumCulled = false;
    this.object.renderOrder = 1;
    this.clear();
  }

  clear() {
    this.object.count = 0;
  }

  /** `x` e `z` são o ponto do chão embaixo do corpo. */
  cast(x: number, z: number, radius: number) {
    const { object, matrix } = this;
    if (radius <= 0.01 || object.count >= this.capacity || this.isWater(x, z)) return;
    matrix.makeScale(radius, 1, radius * this.flatness).setPosition(x, HEIGHT, z);
    object.setMatrixAt(object.count++, matrix);
    object.instanceMatrix.needsUpdate = true;
  }
}
