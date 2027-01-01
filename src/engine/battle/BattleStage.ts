import { Group, Vector3 } from 'three';
import type { Battle } from '@/domain/battle/Battle';
import type { BossPhase } from '@/domain/battle/types';
import { cellCenter } from '@/domain/grid';
import type { Frame } from '../frame';
import type { GardenWorld } from '../world/GardenWorld';
import { MowerActor } from './MowerActor';
import { GooField } from './boss/GooField';
import { GOO_COLORS, GooSpikes } from './boss/GooSpikes';
import { createFighter, type Fighter, type LookOf } from './fighter';
import { ZombieActor } from './ZombieActor';
import { ShovelActor } from './ShovelActor';
import { SunField } from './SunField';
import { ZombieLineup } from './ZombieLineup';

/** Do pé do gigante até onde o tronco bate. */
const SMASH_AHEAD = 1;
const CONFETTI = ['#ffd23e', '#ff6fa8', '#4fc6de', '#8ed84a', '#ffffff'];

/** O que se ouve no começo de cada etapa. O salto começa com a batida do giro, e a saída da concha, com a queda. */
const BOSS_SOUNDS: Partial<Record<BossPhase, string>> = {
  spat: 'boss-spit',
  hide: 'boss-hide',
  rev: 'boss-spin',
  hop: 'boss-splat',
  emerge: 'boss-land',
};

/** Mostra uma batalha em 3D: traduz o que as regras decidiram em zumbis, golpes e sons. */
export class BattleStage {
  readonly object = new Group();
  private readonly zombies = new Map<string, Fighter>();
  /** Já saíram das regras, mas ainda estão caindo. */
  private leaving: Fighter[] = [];
  /** O cortador de cada fileira, até ele ser usado. */
  private readonly mowers = new Map<number, MowerActor>();
  readonly shovel: ShovelActor;
  readonly suns: SunField;
  /** A gosma que o chefão deixa no chão e a que ele cospe. */
  private readonly goo: GooField;
  private readonly spikes: GooSpikes;
  private looks: LookOf | null = null;
  /** Os zumbis à mostra enquanto a pessoa escolhe as plantas. */
  private lineup: ZombieLineup | null = null;

  constructor(
    private readonly world: GardenWorld,
    readonly rules: Battle,
  ) {
    this.shovel = new ShovelActor(world);
    this.goo = new GooField(world);
    this.spikes = new GooSpikes(world);
    this.suns = new SunField(world.map.grid);
    this.object.add(this.shovel.root, this.suns.object, this.goo.object, this.spikes.object);
    for (const mower of rules.mowers) {
      const actor = new MowerActor(world, mower);
      this.mowers.set(mower.row, actor);
      this.object.add(actor.root);
    }
  }

  /** Os zumbis da fase já chegaram da internet. */
  get isReady() {
    return this.looks !== null;
  }

  start() {
    const { events } = this.rules;
    const stops = [
      events.on('spawned', (zombie) => {
        if (!this.looks) return;
        const actor = createFighter(this.world, zombie, this.looks(zombie.stats.id));
        this.zombies.set(zombie.id, actor);
        this.object.add(actor.root);
        if (zombie.stats.boss) this.say('boss-arrive', actor.root.position);
      }),
      events.on('attack', ({ plantId, charged }) => {
        const plant = this.world.actor(plantId);
        plant?.perform('attack');
        if (charged) plant?.cue('charged');
      }),
      events.on('sunComing', ({ plantId }) => this.world.actor(plantId)?.perform('attack')),
      events.on('shotLanded', ({ plantId, stops }) =>
        this.world.projectiles.strike(plantId, stops),
      ),
      events.on('aimed', ({ plantId, high }) =>
        this.world.actor(plantId)?.cue(high ? 'aimedHigh' : 'aimedLow'),
      ),
      events.on('blocked', ({ zombieId }) => this.walker(zombieId)?.block()),
      events.on('balloonHurt', ({ zombieId }) => this.walker(zombieId)?.dentBalloon()),
      events.on('popped', ({ zombieId }) => this.walker(zombieId)?.pop()),
      events.on('vaulting', ({ zombieId }) => this.walker(zombieId)?.vault()),
      events.on('throwing', ({ zombieId }) => this.walker(zombieId)?.throwRider()),
      events.on('thrown', ({ zombieId, riderId }) => {
        const from = this.walker(zombieId)?.letGo();
        if (from) this.walker(riderId)?.flyFrom(from);
      }),
      events.on('zombieHurt', ({ zombieId, cause }) =>
        this.zombies.get(zombieId)?.hurt(cause === 'drain' || cause === 'burn'),
      ),
      events.on('zombieDied', ({ zombieId, cause }) => {
        const zombie = this.dismiss(zombieId);
        zombie?.fall(cause);
        // o arremessado só faz barulho quando chega ao chão
        const isHeard = zombie instanceof ZombieActor && (cause === 'hit' || cause === 'burn');
        if (isHeard) this.say('fall', zombie.root.position);
        if (cause === 'mower') this.world.quake.kick(0.04);
      }),
      events.on('caught', ({ plantId, zombieId }) => {
        const plant = this.world.actor(plantId);
        plant?.cue('caught');
        const zombie = this.dismiss(zombieId);
        if (zombie instanceof ZombieActor) {
          zombie.gulp(() => plant?.bitePoint() ?? new Vector3());
        }
      }),
      events.on('digested', ({ plantId }) => this.world.actor(plantId)?.cue('digested')),
      events.on('armed', ({ plantId }) => this.world.actor(plantId)?.cue('armed')),
      events.on('exploded', ({ plantId }) => this.world.actor(plantId)?.cue('exploded')),
      events.on('drained', ({ plantId, zombieIds, full }) => {
        const chests = zombieIds.flatMap((id) => this.zombies.get(id)?.chest() ?? []);
        this.world.actor(plantId)?.drain(chests, full);
      }),
      events.on('fading', ({ plantId }) => this.world.actor(plantId)?.cue('fading')),
      events.on('burrowed', ({ plantId }) => this.world.actor(plantId)?.cue('burrowed')),
      events.on('surfaced', ({ plantId }) => this.world.actor(plantId)?.cue('surfaced')),
      events.on('stabbed', ({ plantId }) => this.world.actor(plantId)?.cue('stabbed')),
      events.on('mowerStarted', ({ row }) => this.say('mower', this.mowers.get(row)?.position)),
      events.on('bitten', ({ plantId, left }) => this.bitten(plantId, left)),
      events.on('plantEaten', ({ plantId }) => this.eaten(plantId)),
      events.on('smashing', ({ zombieId }) => this.walker(zombieId)?.smash()),
      events.on('smashed', ({ zombieId }) => this.smashed(zombieId)),
      events.on('crushed', ({ plantId }) => this.crushed(plantId)),
      events.on('slimed', ({ plantId, left }) => this.slimed(plantId, left)),
      events.on('bossActs', ({ zombieId, phase }) => this.bossActs(zombieId, phase)),
      events.on('cracked', ({ zombieId }) =>
        this.say('boss-crack', this.zombies.get(zombieId)?.root.position),
      ),
      events.on('enraged', ({ zombieId }) =>
        this.say('boss-rage', this.zombies.get(zombieId)?.root.position),
      ),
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
    this.goo.update(frame, this.rules.slime);
    this.spikes.update(frame);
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

  /** Um zumbi comum, com o que só ele faz. */
  private walker(zombieId: string) {
    const zombie = this.zombies.get(zombieId);
    return zombie instanceof ZombieActor ? zombie : undefined;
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

  /** A gosma queima: a planta treme e solta bolhas verdes. */
  private slimed(plantId: string, left: number) {
    const plant = this.world.actor(plantId);
    if (!plant) return;
    plant.flinch(left);
    const { x, z } = plant.position;
    const position = this.world.lean.apply(new Vector3(x, 0.25, z));
    this.say('slime', position);
    this.world.particles.burst(position, {
      colors: GOO_COLORS,
      count: this.world.calm ? 1 : 5,
      speed: 0.8,
      lift: 1.9,
      size: 0.055,
    });
  }

  /** O chefão passou por cima. */
  private crushed(plantId: string) {
    this.say('boss-crush', this.world.actor(plantId)?.root.position);
    this.world.quake.kick(0.04);
  }

  /** O som, a gosma e o tremor de cada etapa dos ataques do chefão. */
  private bossActs(zombieId: string, phase: BossPhase) {
    const boss = this.zombies.get(zombieId);
    const rules = this.rules.zombies.find(({ id }) => id === zombieId);
    if (!boss || !rules?.stats.boss) return;
    const { grid } = this.world.map;
    const { x, z } = cellCenter(grid, { col: rules.x, row: rules.row });
    const sound = BOSS_SOUNDS[phase];
    if (sound) this.say(sound, boss.root.position);
    if (phase === 'spat') {
      const { reach, speed } = rules.stats.boss.spit;
      this.spikes.wave(x, z, reach * grid.tile, speed * grid.tile);
      this.spikes.drops(x, z, 14);
    } else if (phase === 'hop') {
      this.spikes.burst(x, z);
      this.spikes.drops(x, z, 24);
      this.world.quake.kick(0.1);
    } else if (phase === 'emerge') this.world.quake.kick(0.07);
  }

  /** O tronco caiu: poeira no chão e a tela treme. */
  private smashed(zombieId: string) {
    const zombie = this.walker(zombieId);
    if (!zombie) return;
    const at = zombie.root.position.clone();
    at.x -= SMASH_AHEAD;
    zombie.land(at);
    this.world.quake.kick(0.07);
  }

  /** O que sobrou da planta voa para todo lado. */
  private eaten(plantId: string) {
    const plant = this.world.actor(plantId);
    if (!plant) return;
    const { x, z } = plant.position;
    this.say('gulp', new Vector3(x, 0, z));
    for (const height of [0.25, 0.65]) {
      this.world.particles.burst(this.world.lean.apply(new Vector3(x, height, z)), {
        colors: plant.crumbs,
        count: this.world.calm ? 3 : 13,
        speed: 1.9,
        lift: 2.4,
        size: 0.085,
      });
    }
  }

  private finish(won: boolean) {
    // a vitória tem música própria
    if (!won) return this.say('lose');
    for (const plant of this.world.readyActors) if (plant.isIdle) plant.perform('happy');
    this.celebrate();
  }

  /** Papel picado saindo do gramado inteiro. */
  private celebrate() {
    const { grid } = this.rules.map;
    for (let i = 0; i < (this.world.calm ? 2 : 14); i++) {
      this.world.scheduler.after(i * 0.13, () => {
        const col = (i * 5) % grid.cols;
        const { x, z } = cellCenter(grid, { col, row: i % grid.rows });
        this.world.particles.burst(this.world.lean.apply(new Vector3(x, 0.4, z)), {
          colors: CONFETTI,
          count: 15,
          speed: 1.5,
          lift: 5.5,
          size: 0.085,
        });
      });
    }
  }
}
