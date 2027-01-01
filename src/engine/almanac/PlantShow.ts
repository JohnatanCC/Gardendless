import { Group, Vector3 } from 'three';
import { cellCenter } from '@/domain/grid';
import type { PlantActor } from '../actors/PlantActor';
import { shatterIce } from '../battle/IceBlock';
import type { Frame } from '../frame';
import type { GardenWorld } from '../world/GardenWorld';
import { CardboardZombie } from './CardboardZombie';
import { Turntable } from './Turntable';

const SPOT = { col: 0, row: 0 };
/** Distância do alvo para quem ataca de longe e para quem só alcança o vizinho. */
const TARGET = { far: 2.45, near: 1.12 };
/** Aqui o gelo dura menos que na batalha, para a pessoa não ficar esperando. */
const FROZEN_TIME = 2.2;
/** O zumbi de papelão cutuca a Noz tantas vezes. O número é a vida que sobra. */
const SHOVES = [0.66, 0.33, 0.05];

/** Goles até a Pimenta-fantasma encher. */
const DRAINS = 5;

/** A planta escolhida no almanaque, com um zumbi de papelão para treinar. */
export class PlantShow {
  readonly object = new Group();
  readonly turntable: Turntable;
  private readonly target = new CardboardZombie(TARGET.far);
  private readonly spotX: number;
  private actor: PlantActor | null = null;
  /** Muda a cada planta, para uma cena pela metade não continuar na seguinte. */
  private scene = 0;
  private busyUntil = 0;
  private clock = 0;

  constructor(private readonly world: GardenWorld) {
    const { x, z } = cellCenter(world.map.grid, SPOT);
    this.spotX = x;
    this.turntable = new Turntable(x, z);
    this.target.root.position.z = z - 0.1;
    this.object.add(this.turntable.object, this.target.root);
    world.projectiles.onLand = ({ x: at }) => {
      if (Math.abs(at - this.target.x) < 0.7) this.target.hit();
    };
  }

  present(actor: PlantActor) {
    this.scene++;
    this.busyUntil = 0;
    this.actor = actor;
    this.target.roll();
    this.turntable.face();
    this.turntable.put(actor.stage);
    actor.appear(SPOT);
    return () => {
      actor.stage.removeFromParent();
      if (this.actor === actor) this.actor = null;
    };
  }

  /** Faz o que ela faz na batalha. Quem ataca de perto espera o alvo chegar. */
  act() {
    const { actor } = this;
    if (!actor?.ready || this.clock < this.busyUntil) return;
    const { attack, sun } = actor.species.battle;
    this.turntable.face();
    if (attack?.kind === 'swallow' || attack?.kind === 'mine') {
      this.target.roll(this.spotX + TARGET.near);
      this.after(0.75, () => actor.perform('attack'));
      this.after(0.75 + attack.windup, () => this.target.hit(true));
      this.after(2.1, () => this.target.roll());
      this.busy(2.9);
    } else if (attack?.kind === 'freeze') {
      this.target.roll(this.spotX + TARGET.near);
      this.after(0.75, () => actor.perform('attack'));
      this.after(0.75 + attack.windup, () => this.target.freeze(FROZEN_TIME));
      this.after(1.1 + attack.windup + FROZEN_TIME, () => this.target.roll());
      this.busy(2 + attack.windup + FROZEN_TIME);
    } else if (attack?.kind === 'drain') this.haunt(actor, attack.windup);
    else if (attack?.kind === 'shot' && attack.trail)
      this.blaze(actor, attack.windup, attack.speed);
    else if (!attack && !sun) this.shove(actor);
    else {
      actor.perform('attack');
      this.busy(1.1);
    }
  }

  get canBurrow() {
    return !!this.actor?.species.battle.burrow;
  }

  /** Entra na terra, espeta quem passa por cima e volta. */
  burrow() {
    const { actor } = this;
    if (!actor?.ready || !this.canBurrow || this.clock < this.busyUntil) return;
    this.turntable.face();
    actor.cue('burrowed');
    this.after(0.3, () => this.target.roll(this.spotX + 0.55));
    for (const at of [1, 1.6, 2.2]) {
      this.after(at, () => {
        actor.cue('stabbed');
        this.target.hit();
      });
    }
    this.after(2.8, () => this.target.roll());
    this.after(3.2, () => actor.cue('surfaced'));
    this.busy(3.7);
  }

  /** Carinho. Devolve `false` se ela está no meio de uma cena. */
  pet() {
    if (!this.actor?.ready || this.clock < this.busyUntil) return false;
    this.actor.perform('happy');
    return true;
  }

  update({ dt }: Frame) {
    this.clock += dt;
    this.turntable.update(dt);
    const { x, z } = this.target.root.position;
    if (this.target.update(dt)) {
      shatterIce(this.world, this.target.root.position, 0.42);
      this.world.sound('crack', this.target.root.position);
    }
    this.world.shadows.cast(x, z, 0.4);
  }

  /** Suga o alvo, começa a sumir e explode antes de a contagem acabar. */
  private haunt(actor: PlantActor, windup: number) {
    this.target.roll(this.spotX + TARGET.near + 0.5);
    for (let i = 0; i < DRAINS; i++) {
      this.after(0.7 + i * 0.45, () => {
        const { x, z } = this.target.root.position;
        actor.drain([new Vector3(x, 0.75, z)], (i + 1) / DRAINS);
        this.target.hit();
      });
    }
    const drained = 0.7 + DRAINS * 0.45;
    this.after(drained, () => actor.cue('fading'));
    this.after(drained + 2.4, () => actor.perform('attack'));
    this.after(drained + 2.4 + windup, () => this.target.hit(true));
    this.after(drained + 3.8, () => this.target.roll());
    this.busy(drained + 4.6);
  }

  /** O tornado passa pelo alvo, que fica queimando no caminho. */
  private blaze(actor: PlantActor, windup: number, speed: number) {
    actor.perform('attack');
    const reached = windup + TARGET.far / (speed * this.world.map.grid.tile);
    this.after(reached, () => this.target.hit(true));
    for (const later of [0.9, 1.7, 2.5]) this.after(reached + later, () => this.target.hit());
    this.busy(reached + 3.2);
  }

  /** O alvo dá trancos na Noz, que racha, aguenta e se recupera. */
  private shove(actor: PlantActor) {
    const close = this.spotX + 0.95;
    this.target.roll(close);
    this.after(0.5, () => actor.perform('attack'));
    SHOVES.forEach((left, i) => {
      this.after(0.9 + i * 0.55, () => {
        actor.flinch(left);
        this.target.hit();
        this.world.sound('bite', actor.root.position);
        this.target.roll(close + 0.45);
      });
      this.after(1.15 + i * 0.55, () => this.target.roll(close));
    });
    this.after(2.7, () => this.target.roll());
    this.after(3.6, () => {
      actor.flinch(1);
      actor.perform('happy');
    });
    this.busy(4.2);
  }

  private busy(seconds: number) {
    this.busyUntil = this.clock + seconds;
  }

  private after(seconds: number, run: () => void) {
    const { scene } = this;
    this.world.scheduler.after(seconds, () => scene === this.scene && run());
  }
}
