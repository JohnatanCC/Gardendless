import { ConeGeometry, IcosahedronGeometry, Mesh, SphereGeometry, type Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlantActor } from '@/engine/actors/PlantActor';
import { ICE_SHARDS } from '@/engine/battle/IceBlock';
import type { Frame } from '@/engine/frame';
import { bare, withSmoothNormals } from '@/engine/render/cartoonMesh';
import { THIN_INK } from '@/engine/render/ink';
import { characterToon } from '@/engine/render/toon';
import { PEA_SPEED } from '../PeaShot';
import { StraightShot } from '../StraightShot';

export const FROST_COLORS = ['#bdf3ff', '#6ccdf0', '#ffffff'];

const BALL = withSmoothNormals(new SphereGeometry(1, 20, 14));
const SHINE = new SphereGeometry(0.26, 10, 8).scale(1, 1, 0.5).translate(-0.3, 0.48, 0.76);
const COLD = characterToon({ color: '#63c3ee' });
const LIGHT = characterToon({ color: '#f2fdff' });
const CRYSTAL = characterToon({ color: '#a4ecfb' });
/** Segundos entre um floco do rastro e o seguinte. */
const FLAKE_EVERY = { plain: 0.11, charged: 0.035 };

/** Bola de gelo com pontas para todo lado, menos para a frente. */
function crystalBall() {
  const spikes = Array.from({ length: 9 }, (_, i) => {
    const around = i * 2.4;
    const back = 0.15 + (i / 8) * 0.95;
    const size = 0.75 + 0.35 * ((i * 5) % 3);
    return bare(
      new ConeGeometry(0.34, size, 4)
        .translate(0, 0.72 + size / 2, 0)
        .rotateZ(back)
        .rotateX(around),
    );
  });
  const shape = mergeGeometries([bare(new IcosahedronGeometry(0.95, 1)), ...spikes]);
  shape.computeVertexNormals();
  return withSmoothNormals(shape);
}
const CRYSTAL_BALL = crystalBall();

/** A bola de gelo: deixa o zumbi lento. Carregada, é maior, tem pontas de cristal e o congela. */
export class FrostShot extends StraightShot {
  private readonly ball: Mesh;
  private nextFlake = 0;

  constructor(
    private readonly shooter: PlantActor,
    from: Vector3,
    private readonly charged: boolean,
  ) {
    const shape = charged ? CRYSTAL_BALL : BALL;
    const ball = new Mesh(shape, charged ? CRYSTAL : COLD);
    ball.add(new Mesh(shape, THIN_INK));
    super(shooter, from, {
      parts: [ball, new Mesh(SHINE, LIGHT)],
      size: charged ? 0.165 : 0.1,
      speed: PEA_SPEED,
      stretch: 0.35,
      colors: charged ? ICE_SHARDS : FROST_COLORS,
    });
    this.ball = ball;
  }

  override update(frame: Frame) {
    const { world } = this.shooter;
    if (this.charged) this.ball.rotation.x += frame.dt * 7;
    this.nextFlake -= frame.dt;
    if (this.nextFlake <= 0 && !world.calm) {
      this.nextFlake = this.charged ? FLAKE_EVERY.charged : FLAKE_EVERY.plain;
      world.particles.burst(this.object.position, {
        colors: FROST_COLORS,
        count: 1,
        speed: 0.25,
        lift: 0.3,
        size: this.charged ? 0.05 : 0.03,
      });
    }
    return super.update(frame);
  }
}
