import { Group, Vector3 } from 'three';
import type { Battle } from '@/domain/battle/Battle';
import type { Frame } from '../frame';
import type { GardenWorld } from '../world/GardenWorld';
import { MowerActor } from './MowerActor';
import { ZombieActor } from './ZombieActor';
import { ShovelActor } from './ShovelActor';
import { SunField } from './SunField';
import { ZombieLineup } from './ZombieLineup';
import type { ZombieLook } from './ZombieRig';

/** Do pé do gigante até onde o tronco bate. */
const SMASH_AHEAD = 1;

/** O corpo de cada tipo de zumbi da fase. */
export type LookOf = (zombieId: string) => ZombieLook;

/** Mostra uma batalha em 3D: traduz o que as regras decidiram em zumbis, golpes e sons. */
export class BattleStage {
  readonly object = new Group();
  private readonly zombies = new Map<string, ZombieActor>();
  /** Já saíram das regras, mas ainda estão caindo. */
  private leaving: ZombieActor[] = [];
  /** O cortador de cada fileira, até ele ser usado. */
  private readonly mowers = new Map<number, MowerActor>();
  readonly shovel: ShovelActor;
  readonly suns: SunField;
  private looks: LookOf | null = null;
  /** Os zumbis à mostra enquanto a pessoa escolhe as plantas. */
  private lineup: ZombieLineup | null = null;

  constructor(
    private readonly world: GardenWorld,
    readonly rules: Battle,
  ) {
    this.shovel = new ShovelActor(world);
    this.suns = new SunField(world.map.grid);
    this.object.add(this.shovel.root, this.suns.object);
    for (const mower of rules.mowers) {
      const actor = new MowerActor(world, mower);
      this.mowers.set(mower.row, actor);
      this.object.add(actor.root);
    }
  }

  start() {
    const { events } = this.rules;
    const stops = [
      events.on('spawned', (zombie) => {
        if (!this.looks) return;
        const actor = new ZombieActor(this.world, zombie, this.looks(zombie.stats.id));
        this.zombies.set(zombie.id, actor);
        this.object.add(actor.root);
      }),
      events.on('attack', ({ plantId }) => this.world.actor(plantId)?.perform('attack')),
      events.on('sunComing', ({ plantId }) => this.world.actor(plantId)?.perform('attack')),
      events.on('shotLanded', ({ plantId, stops }) =>
        this.world.projectiles.strike(plantId, stops),
      ),
      events.on('aimed', ({ plantId, high }) =>
        this.world.actor(plantId)?.cue(high ? 'aimedHigh' : 'aimedLow'),
      ),
      events.on('blocked', ({ zombieId }) => this.zombies.get(zombieId)?.block()),
      events.on('popped', ({ zombieId }) => this.zombies.get(zombieId)?.pop()),
      events.on('vaulting', ({ zombieId }) => this.zombies.get(zombieId)?.vault()),
      events.on('zombieHurt', ({ zombieId }) => this.zombies.get(zombieId)?.hurt()),
      events.on('zombieDied', ({ zombieId }) => {
        const zombie = this.dismiss(zombieId);
        zombie?.fall();
        if (zombie) this.say('fall', zombie.root.position);
      }),
      events.on('caught', ({ plantId, zombieId }) => {
        const plant = this.world.actor(plantId);
        plant?.cue('caught');
        this.dismiss(zombieId)?.gulp(() => plant?.bitePoint() ?? new Vector3());
      }),
      events.on('digested', ({ plantId }) => this.world.actor(plantId)?.cue('digested')),
      events.on('armed', ({ plantId }) => this.world.actor(plantId)?.cue('armed')),
      events.on('exploded', ({ plantId }) => this.world.actor(plantId)?.cue('exploded')),
      events.on('burrowed', ({ plantId }) => this.world.actor(plantId)?.cue('burrowed')),
      events.on('surfaced', ({ plantId }) => this.world.actor(plantId)?.cue('surfaced')),
      events.on('stabbed', ({ plantId }) => this.world.actor(plantId)?.cue('stabbed')),
      events.on('mowerStarted', ({ row }) => this.say('mower', this.mowers.get(row)?.position)),
      events.on('bitten', ({ plantId, left }) => this.bitten(plantId, left)),
      events.on('smashing', ({ zombieId }) => this.zombies.get(zombieId)?.smash()),
      events.on('smashed', ({ zombieId, plantId }) => this.smashed(zombieId, plantId)),
      events.on('dugUp', ({ cell }) => {
        this.shovel.dig(cell);
        this.say('dig', this.shovel.root.position);
      }),
      events.on('hugeWave', () => this.say('wave')),
      events.on('finished', ({ won }) => this.finish(won)),
    ];
    return () => stops.forEach((stop) => stop());
  }

  /** A fase só corre depois que as plantas dela e os zumbis carregaram. */
  begin(looks: LookOf) {
    // o carregamento pode terminar duas vezes, e os zumbis à mostra são um grupo só
    if (this.looks) return;
    this.looks = looks;
    if (this.rules.status !== 'choosing') return;
    this.lineup = new ZombieLineup(this.world, this.rules, looks);
    this.object.add(this.lineup.object);
  }

  update(frame: Frame) {
    if (!this.looks) return;
    this.rules.update(frame.dt);
    this.shovel.update(frame);
    this.suns.update(frame, this.rules.drops);
    if (this.lineup && !this.lineup.update(frame)) this.lineup = null;
    this.zombies.forEach((zombie) => zombie.update(frame));
    this.mowers.forEach((mower, row) => {
      if (mower.update(frame)) return;
      this.mowers.delete(row);
      this.object.remove(mower.root);
      mower.dispose();
    });
    this.leaving = this.leaving.filter((zombie) => {
      if (zombie.update(frame)) return true;
      this.object.remove(zombie.root);
      zombie.dispose();
      return false;
    });
  }

  /** Som da batalha, vindo de um ponto do gramado. */
  say(name: string, from?: Vector3) {
    this.world.sound(name, from);
  }

  private dismiss(zombieId: string) {
    const zombie = this.zombies.get(zombieId);
    if (!zombie) return undefined;
    this.zombies.delete(zombieId);
    this.leaving.push(zombie);
    return zombie;
  }

  private bitten(plantId: string, left: number) {
    const plant = this.world.actor(plantId);
    if (!plant) return;
    plant.flinch(left);
    const { x, z } = plant.position;
    const position = this.world.lean.apply(new Vector3(x + 0.3, 0.5, z));
    this.say('bite', position);
    this.world.particles.burst(position, {
      colors: plant.crumbs,
      count: this.world.calm ? 1 : 4,
      speed: 0.9,
      lift: 1.8,
      size: 0.045,
    });
  }

  /** O tronco caiu: poeira no chão e, se havia planta, o que sobrou dela para todo lado. */
  private smashed(zombieId: string, plantId: string | null) {
    const zombie = this.zombies.get(zombieId);
    if (!zombie) return;
    const plant = plantId ? this.world.actor(plantId) : undefined;
    const at = zombie.root.position.clone();
    at.x -= SMASH_AHEAD;
    zombie.land(at);
    if (!plant) return;
    this.world.particles.burst(at, {
      colors: plant.crumbs,
      count: this.world.calm ? 4 : 22,
      speed: 2,
      lift: 2.6,
      size: 0.08,
    });
  }

  private finish(won: boolean) {
    // a vitória tem música própria
    if (!won) return this.say('lose');
    for (const plant of this.world.readyActors) if (plant.isIdle) plant.perform('happy');
  }
}
