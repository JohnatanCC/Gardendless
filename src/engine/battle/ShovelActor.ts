import {
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Shape,
  TorusGeometry,
  Vector3,
} from 'three';
import { damp, keyframes } from '@/core/math';
import { cellCenter } from '@/domain/grid';
import type { Cell } from '@/domain/types';
import type { Frame } from '../frame';
import { cartoonMesh, disposeObject } from '../render/cartoonMesh';
import { THIN_INK } from '../render/ink';
import { characterToon } from '../render/toon';
import type { GardenWorld } from '../world/GardenWorld';

const SOIL = ['#a5684a', '#8c5239', '#c08058'];
/** A cavada: mergulha, faz alavanca e sobe. */
const SCOOP = { times: [0, 0.12, 0.3, 0.5], down: [0, 1, 0.8, 0], turn: [0, 0, 1, 0.2] };
const TILT = MathUtils.degToRad(-28);

/** A pá, com a ponta da lâmina na origem e o cabo para cima. */
function createShovel() {
  const blade = new Shape();
  blade.moveTo(0, 0);
  blade.quadraticCurveTo(0.2, 0.08, 0.19, 0.44).lineTo(-0.19, 0.44);
  blade.quadraticCurveTo(-0.2, 0.08, 0, 0);
  const steel = characterToon({ color: '#b9c6ce' });
  const wood = characterToon({ color: '#d28b45' });
  const red = characterToon({ color: '#dc473d' });
  const ink = { ink: THIN_INK };
  const metal = new ExtrudeGeometry(blade, { depth: 0.05, bevelEnabled: false });
  return new Group().add(
    cartoonMesh(metal.translate(0, 0, -0.025), steel, ink),
    cartoonMesh(new CylinderGeometry(0.06, 0.07, 0.16, 12).translate(0, 0.48, 0), steel, ink),
    cartoonMesh(new CylinderGeometry(0.04, 0.045, 0.62, 12).translate(0, 0.84, 0), wood, ink),
    cartoonMesh(new TorusGeometry(0.11, 0.036, 8, 20).translate(0, 1.24, 0), red, ink),
  );
}

/** A pá da batalha: paira sobre a planta apontada e cava quando as regras dizem que ela saiu. */
export class ShovelActor {
  readonly root = createShovel();
  private aimed: Cell | null = null;
  private digging: { cell: Cell; clock: number } | null = null;
  private size = 0;
  private readonly spot = new Vector3();

  constructor(private readonly world: GardenWorld) {
    this.root.visible = false;
  }

  aim(cell: Cell | null) {
    this.aimed = cell;
  }

  dig(cell: Cell) {
    this.aimed = null;
    this.digging = { cell, clock: 0 };
    this.size = 1;
    const { x, z } = cellCenter(this.world.map.grid, cell);
    const { calm, lean, particles } = this.world;
    const at = lean.apply(new Vector3(x, 0.12, z));
    const burst = { speed: 1.7, lift: 2.8 };
    particles.burst(at, { ...burst, colors: SOIL, count: calm ? 4 : 18, size: 0.07 });
    particles.burst(at, {
      ...burst,
      colors: ['#5fae3c', '#8fce55'],
      count: calm ? 2 : 8,
      size: 0.06,
    });
  }

  update({ dt, time }: Frame) {
    const { root, digging, world } = this;
    const cell = digging?.cell ?? this.aimed;
    this.size = damp(this.size, cell ? 1 : 0, 16, dt);
    root.visible = this.size > 0.03;
    if (!root.visible) return;
    let down = 0;
    let turn = 0;
    if (digging) {
      digging.clock += dt;
      down = keyframes(digging.clock, SCOOP.times, SCOOP.down);
      turn = keyframes(digging.clock, SCOOP.times, SCOOP.turn);
      if (digging.clock > SCOOP.times[3]) this.digging = null;
    }
    if (cell) {
      const { x, z } = cellCenter(world.map.grid, cell);
      const bob = world.calm ? 0 : Math.sin(time * 5) * 0.05;
      this.spot.set(x + 0.28, 0.55 + bob - 0.55 * down, z + 0.12);
      world.lean.apply(this.spot);
      // flutua mais perto da câmera do que a planta, para não sumir atrás dela
      this.spot.y += 0.5;
      root.position.copy(this.spot);
    }
    root.rotation.set(-world.lean.angle, 0, TILT - 0.7 * turn);
    root.scale.setScalar(Math.max(0.001, this.size));
  }

  dispose() {
    disposeObject(this.root);
  }
}
