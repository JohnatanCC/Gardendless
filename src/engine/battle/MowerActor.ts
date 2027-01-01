import { Group, Mesh, Vector3 } from 'three';
import { MOWER_SPEED } from '@/domain/battle/Battle';
import type { Mower } from '@/domain/battle/types';
import { cellCenter } from '@/domain/grid';
import type { Frame } from '../frame';
import { THIN_INK } from '../render/ink';
import { toon } from '../render/toon';
import type { GardenWorld } from '../world/GardenWorld';
import { mowerShape } from './mowerShape';

/** Vira um pouco para a câmera, para a frente dele aparecer. */
const YAW = -0.3;
const SIZE = 0.78;
const SHADOW = 0.36;
/** Quadrados depois do gramado até sumir na névoa. */
const EXIT = 2.6;
/** Segundos entre um punhado de grama e outro. */
const CLIPPINGS_EVERY = 0.07;
const CLIPPINGS = ['#8fd163', '#6fba5b', '#a3dc76'];

/** O cortador de uma fileira: fica parado na calçada e, quando a regra manda, atravessa o gramado. */
export class MowerActor {
  readonly root = new Group();
  private readonly body = new Group();
  private readonly shape = mowerShape();
  private readonly paint = toon({ vertexColors: true });
  private readonly z: number;
  private x: number;
  private clock = 0;
  private nextClippings = 0;

  constructor(
    private readonly world: GardenWorld,
    private readonly mower: Mower,
  ) {
    this.x = mower.x;
    this.z = cellCenter(world.map.grid, { col: 0, row: mower.row }).z;
    const mesh = new Mesh(this.shape, this.paint);
    this.body.add(mesh, new Mesh(this.shape, THIN_INK));
    this.body.rotation.y = YAW;
    this.root.add(this.body);
    this.root.scale.setScalar(SIZE);
    this.root.rotation.x = -world.lean.angle;
    this.follow();
  }

  get position() {
    return this.root.position;
  }

  /** Avança a animação. Devolve `false` quando já pode sair de cena. */
  update({ dt }: Frame) {
    this.world.shadows.cast(this.root.position.x, this.z, SHADOW);
    if (!this.mower.running) return true;
    // as regras param com o fim da fase, mas ele termina a travessia
    this.x += MOWER_SPEED * dt;
    this.clock += dt;
    this.follow();
    // treme com o motor e empina de leve na arrancada
    this.body.position.y = Math.abs(Math.sin(this.clock * 38)) * 0.03;
    this.body.rotation.z = 0.16 * Math.exp(-this.clock * 5) + Math.sin(this.clock * 31) * 0.02;
    this.throwClippings(dt);
    return this.x < this.world.map.grid.cols + EXIT;
  }

  dispose() {
    this.shape.dispose();
    this.paint.dispose();
  }

  private follow() {
    const { x } = cellCenter(this.world.map.grid, { col: this.x, row: 0 });
    this.world.lean.apply(this.root.position.set(x, 0.02, this.z));
  }

  private throwClippings(dt: number) {
    this.nextClippings -= dt;
    if (this.nextClippings > 0 || this.x > this.world.map.grid.cols - 0.5) return;
    this.nextClippings = CLIPPINGS_EVERY;
    const { x } = this.root.position;
    this.world.particles.burst(this.world.lean.apply(new Vector3(x - 0.3, 0.15, this.z)), {
      colors: CLIPPINGS,
      count: this.world.calm ? 1 : 3,
      speed: 0.9,
      lift: 1.8,
      size: 0.05,
    });
  }
}
