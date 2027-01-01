import { Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, Vector3 } from 'three';
import { lerp, smoothstep, TAU } from '@/core/math';
import { dice } from '@/core/random';
import type { Frame } from '../frame';
import type { GardenWorld } from '../world/GardenWorld';

const LIFE = 0.42;
const POINTS = 13;
/** Do contorno para o miolo, o tamanho de cada estrela. */
const LAYERS = [1.07, 1, 0.76, 0.5];
/** As cores dessas estrelas e a do clarão. */
const KINDS = {
  fire: { layers: ['#2a1710', '#ff7a1c', '#ffd23e', '#fffbe0'], light: '#ffc46b', glow: 9 },
  ice: { layers: ['#0f3a4c', '#35b6d6', '#9eeaf5', '#f6ffff'], light: '#8fe4ff', glow: 3.5 },
  ghost: { layers: ['#1d3a66', '#4f9fe0', '#b5e4ff', '#ffffff'], light: '#9fd8ff', glow: 3 },
};
export type BlastKind = keyof typeof KINDS;

/** Estrela de pontas desiguais, como o estouro de um desenho animado. */
function burstShape() {
  const shape = new Shape();
  for (let i = 0; i < POINTS * 2; i++) {
    const angle = (i / (POINTS * 2)) * TAU;
    const radius = i % 2 ? 0.64 : 0.9 + 0.22 * Math.sin(i * 2.7);
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  return new ShapeGeometry(shape);
}

const paintsOf = (kind: BlastKind) =>
  KINDS[kind].layers.map(
    (color) =>
      new MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false }),
  );

interface Blast {
  object: Group;
  position: Vector3;
  kind: BlastKind;
  size: number;
  age: number;
}

/** Os estouros das explosões: uma estrela que abre de uma vez, com um clarão na grama em volta. */
export class Blasts {
  readonly object = new Group();
  private blasts: Blast[] = [];
  private readonly shape = burstShape();
  private readonly paints = {
    fire: paintsOf('fire'),
    ice: paintsOf('ice'),
    ghost: paintsOf('ghost'),
  };

  constructor(private readonly world: GardenWorld) {}

  /** `size` é o raio da estrela aberta. */
  at(position: Vector3, size: number, kind: BlastKind = 'fire') {
    const object = new Group();
    LAYERS.forEach((scale, i) => {
      const star = new Mesh(this.shape, this.paints[kind][i]);
      star.scale.setScalar(scale);
      // a estrela fica atrás dos pedaços que voam, mas por cima de quem está em volta
      star.renderOrder = 10 + i;
      object.add(star);
    });
    object.position.copy(position);
    object.rotation.z = dice.range(0, TAU);
    this.object.add(object);
    this.blasts.push({ object, position: position.clone(), kind, size, age: 0 });
  }

  update({ dt }: Frame) {
    const { camera, lights } = this.world;
    this.blasts = this.blasts.filter((blast) => {
      blast.age += dt;
      const { object, position, kind, size, age } = blast;
      const k = age / LIFE;
      // abre de uma vez, segura um instante e fecha
      const open = lerp(0.35, 1, 1 - (1 - Math.min(1, k * 3)) ** 3);
      object.scale.setScalar(Math.max(1e-3, size * open * (1 - smoothstep(k, 0.55, 1))));
      const turn = object.rotation.z;
      object.quaternion.copy(camera.quaternion);
      object.rotation.z = turn;
      lights.shine({
        position,
        color: KINDS[kind].light,
        intensity: KINDS[kind].glow * size * (1 - k),
      });
      if (k < 1) return true;
      this.object.remove(object);
      return false;
    });
  }
}
