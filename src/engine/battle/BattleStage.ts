import { Group, Vector3 } from 'three';
import type { Battle } from '@/domain/battle/Battle';
import type { Frame } from '../frame';
import type { GardenWorld } from '../world/GardenWorld';
import { ZombieActor } from './ZombieActor';
import type { ZombieLook } from './ZombieRig';

const LEAVES = ['#5fae3c', '#3f8f35', '#8fce55'];

/** Mostra uma batalha em 3D: traduz o que as regras decidiram em zumbis, golpes e sons. */
export class BattleStage {
  readonly object = new Group();
  private readonly zombies = new Map<string, ZombieActor>();
  /** Já saíram das regras, mas ainda estão caindo. */
  private leaving: ZombieActor[] = [];
  private look: ZombieLook | null = null;

  constructor(
    private readonly world: GardenWorld,
    readonly rules: Battle,
  ) {}

  start() {
    const { events } = this.rules;
    const stops = [
      events.on('spawned', (zombie) => {
        if (!this.look) return;
        const actor = new ZombieActor(this.world, zombie, this.look);
        this.zombies.set(zombie.id, actor);
        this.object.add(actor.root);
      }),
      events.on('attack', ({ plantId }) => this.world.actor(plantId)?.perform('attack')),
      events.on('shotLanded', ({ plantId }) => this.world.projectiles.strike(plantId)),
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
      events.on('bitten', ({ plantId }) => this.bitten(plantId)),
      events.on('hugeWave', () => this.say('wave')),
      events.on('finished', ({ won }) => this.finish(won)),
    ];
    return () => stops.forEach((stop) => stop());
  }

  /** A fase só corre depois que as plantas dela e os zumbis carregaram. */
  begin(look: ZombieLook) {
    this.look = look;
  }

  update(frame: Frame) {
    if (!this.look) return;
    this.rules.update(frame.dt);
    this.zombies.forEach((zombie) => zombie.update(frame));
    this.leaving = this.leaving.filter((zombie) => {
      if (zombie.update(frame)) return true;
      this.object.remove(zombie.root);
      zombie.dispose();
      return false;
    });
  }

  /** Som da batalha, vindo de um ponto do gramado. */
  say(name: string, from?: Vector3) {
    const pan = from ? this.world.panOf(from) : 0;
    this.world.audio.play(`battle/${name}`, { pan });
  }

  private dismiss(zombieId: string) {
    const zombie = this.zombies.get(zombieId);
    if (!zombie) return undefined;
    this.zombies.delete(zombieId);
    this.leaving.push(zombie);
    return zombie;
  }

  private bitten(plantId: string) {
    const plant = this.world.actor(plantId);
    if (!plant) return;
    plant.flinch();
    const { x, z } = plant.position;
    const position = new Vector3(x + 0.3, 0.5, z);
    this.say('bite', position);
    this.world.particles.burst(position, {
      colors: LEAVES,
      count: this.world.calm ? 1 : 4,
      speed: 0.9,
      lift: 1.8,
      size: 0.045,
    });
  }

  private finish(won: boolean) {
    this.say(won ? 'win' : 'lose');
    if (!won) return;
    for (const plant of this.world.readyActors) if (plant.isIdle) plant.perform('happy');
  }
}
