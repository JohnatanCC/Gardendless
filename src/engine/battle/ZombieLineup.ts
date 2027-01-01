import { Group, MathUtils } from 'three';
import { damp } from '@/core/math';
import { newZombie, type Battle } from '@/domain/battle/Battle';
import { lineup, lineupSpots } from '@/domain/battle/lineup';
import { gridDepth, gridWidth } from '@/domain/grid';
import type { Frame } from '../frame';
import type { GardenWorld } from '../world/GardenWorld';
import type { LookOf } from './BattleStage';
import { ZombieActor } from './ZombieActor';

/** A calçada que a névoa descobre, no mundo. */
export const LINEUP = { x: [6.5, 9.3], z: [-2.5, 2.75] } as const;
/** Quadrados por segundo com que eles voltam para a névoa quando a fase começa. */
const RETREAT = 3.4;

/** Os zumbis da fase esperando na calçada enquanto a pessoa escolhe as plantas. */
export class ZombieLineup {
  readonly object = new Group();
  private readonly members: { zombie: ReturnType<typeof newZombie>; actor: ZombieActor }[];

  constructor(
    private readonly world: GardenWorld,
    private readonly rules: Battle,
    looks: LookOf,
  ) {
    const { grid } = rules.map;
    const ids = lineup(rules.level.waves);
    // os grandes ficam no fundo, para não esconder ninguém
    const ordered = ids.toSorted((a, b) => bulk(looks, b) - bulk(looks, a));
    const spots = lineupSpots(ids.length);
    this.members = ordered.map((kind, i) => {
      const x = MathUtils.lerp(...LINEUP.x, spots[i].across);
      const z = MathUtils.lerp(...LINEUP.z, spots[i].down);
      const zombie = newZombie(`mostra-${i}`, rules.zombieStats(kind), {
        x: (x + gridWidth(grid) / 2) / grid.tile - 0.5,
        row: (z + gridDepth(grid) / 2) / grid.tile - 0.5,
      });
      const actor = new ZombieActor(world, zombie, looks(kind), { waiting: true });
      this.object.add(actor.root);
      return { zombie, actor };
    });
  }

  /** Descobre a calçada e, quando a fase começa, cobre de novo. Devolve `false` quando ninguém mais aparece. */
  update(frame: Frame) {
    const { clearing, calm } = this.world;
    const waiting = this.rules.status === 'choosing';
    clearing.value = calm ? Number(waiting) : damp(clearing.value, waiting ? 1 : 0, 2.6, frame.dt);
    if (!waiting && clearing.value < 0.02) {
      clearing.value = 0;
      this.dispose();
      return false;
    }
    for (const { zombie, actor } of this.members) {
      if (!waiting) zombie.x += RETREAT * frame.dt;
      actor.update(frame);
    }
    return true;
  }

  private dispose() {
    for (const { actor } of this.members) actor.dispose();
    this.object.removeFromParent();
  }
}

const bulk = (looks: LookOf, kind: string) => (looks(kind).body.shadow > 0.6 ? 1 : 0);
