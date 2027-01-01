import { ConeGeometry, Group } from 'three';
import { damp, TAU } from '@/core/math';
import { withSmoothNormals } from '@/engine/render/cartoonMesh';
import { thornMeshes } from './thorn';

const COUNT = 9;
const HEIGHT = 0.21;
/** Meia largura, altura na tela e profundidade da roda de espinhos. */
const RING = { x: 0.56, y: 0.18, z: 0.28 };
/** Segundos em que eles se agitam a cada golpe. */
const SHAKE = 0.6;
const CONE = withSmoothNormals(new ConeGeometry(0.052, HEIGHT, 10).translate(0, HEIGHT / 2, 0));

/** Os espinhos que saem da terra em volta do cacto enterrado e ferem quem pisa. */
export class GroundSpikes {
  readonly object = new Group();
  private readonly spikes = Array.from({ length: COUNT }, (_, i) => {
    const angle = ((i + 0.5) / COUNT) * TAU;
    const spike = new Group().add(...thornMeshes(CONE));
    // inclinados como as plantas, os de trás aparecem mais altos
    spike.position.set(
      RING.x * Math.cos(angle),
      -RING.y * Math.sin(angle),
      RING.z * Math.sin(angle),
    );
    return { spike, tilt: -0.5 * Math.cos(angle), size: 0.85 + 0.3 * ((i * 0.37) % 1) };
  });
  private out = 0;
  private shaking = 0;

  constructor() {
    this.object.add(...this.spikes.map(({ spike }) => spike));
    this.object.visible = false;
  }

  stab() {
    this.shaking = SHAKE;
  }

  /** Força da agitação agora, de 0 a 1. */
  get force() {
    return this.shaking / SHAKE;
  }

  update(dt: number, buried: boolean) {
    this.out = damp(this.out, buried ? 1 : 0, 11, dt);
    this.shaking = Math.max(0, this.shaking - dt);
    this.object.visible = this.out > 0.02;
    if (!this.object.visible) return;
    this.spikes.forEach(({ spike, tilt, size }, i) => {
      const swing = Math.sin(this.shaking * 44 + i * 2.4) * this.force;
      const width = size * Math.min(1, this.out * 1.5);
      spike.scale.set(width, size * this.out * (1 + 0.5 * this.force + 0.35 * swing), width);
      spike.rotation.z = tilt + 0.3 * swing;
    });
  }
}
