import type { Emitter } from '@/core/Emitter';
import type { Random } from '@/core/random';
import type { Grid } from '../types';
import { occupies } from './rows';
import type {
  BattleEvents,
  Boss,
  BossAct,
  BossPhase,
  PlantInBattle,
  Slime,
  ZombieInBattle,
} from './types';

/** Distância, à frente do corpo, em que a planta já fica embaixo dele. */
const CRUSH_REACH = 0.5;
/** Só ataca depois de entrar: a frente dele já passou deste tanto da borda. */
const ENTERED = 0.8;
/** Segundos do primeiro ataque, contando de quando ele entra. */
const FIRST_ATTACK = 3;
/** A gosma fere em golpes, um por segundo. */
const SLIME_EVERY = 1;

/** Quantas vezes a concha já rachou com esta fração da vida. */
export const cracksAt = ({ cracks }: Boss, share: number) =>
  cracks.filter((at) => share <= at).length;

interface Context {
  events: Emitter<BattleEvents>;
  random: Random;
  grid: Grid;
  plants(): readonly PlantInBattle[];
  lose(plant: PlantInBattle): void;
}

/** A onda do cuspe, correndo para a casa. */
interface SpitWave {
  zombie: ZombieInBattle;
  from: number;
  front: number;
  end: number;
  speed: number;
  damage: number;
  hit: PlantInBattle[];
}

/** As regras do chefão: rastejar, esmagar, deixar gosma, cuspir, girar e mudar de fileiras. */
export class BossFight {
  slime: Slime[] = [];
  private waves: SpitWave[] = [];
  private readonly clocks = new WeakMap<ZombieInBattle, { attack: number; slide: number }>();
  private readonly furious = new WeakSet<ZombieInBattle>();
  private nextSting = SLIME_EVERY;
  /** O dano da gosma que está no chão. */
  private sting = 0;

  constructor(private readonly context: Context) {}

  /** Uma posição entre duas fileiras. */
  pickRow() {
    const pairs = Math.max(1, this.context.grid.rows - 1);
    return Math.floor(this.context.random.next() * pairs) + 0.5;
  }

  update(zombie: ZombieInBattle, boss: Boss, dt: number) {
    let clocks = this.clocks.get(zombie);
    if (!clocks)
      this.clocks.set(zombie, (clocks = { attack: FIRST_ATTACK, slide: boss.slide.every }));
    const hurry = this.isFurious(zombie, boss) ? boss.fury.pace : 1;
    if (zombie.act) {
      this.updateAct(zombie, boss, zombie.act, dt * hurry);
      if (!zombie.act) clocks.attack = boss.every;
    } else {
      zombie.x -= zombie.stats.speed * dt;
      const hasEntered = zombie.x <= this.context.grid.cols - ENTERED;
      if (hasEntered) {
        clocks.attack -= dt * hurry;
        clocks.slide -= dt;
      }
      this.slide(zombie, boss, clocks, dt);
      if (zombie.slidingTo === null && clocks.attack <= 0) this.startAttack(zombie, boss);
    }
    // girando no ar ou disparado, ele não toca no chão
    const isCrawling = !zombie.act || !['dash', 'hop'].includes(zombie.act.phase);
    if (!isCrawling) return;
    this.crushUnder(zombie, boss);
    this.smear(zombie, boss);
  }

  /** A concha racha conforme a vida cai. */
  wear(zombie: ZombieInBattle, boss: Boss) {
    const { events } = this.context;
    const share = zombie.health / zombie.stats.health;
    const stage = cracksAt(boss, share);
    while (zombie.cracks < stage) {
      zombie.cracks++;
      events.emit('cracked', { zombieId: zombie.id, stage: zombie.cracks });
    }
    if (this.isFurious(zombie, boss) && !this.furious.has(zombie)) {
      this.furious.add(zombie);
      events.emit('enraged', { zombieId: zombie.id });
    }
  }

  /** As ondas correm, a gosma seca e fere as plantas que estão nela. */
  updateSlime(dt: number) {
    this.waves = this.waves.filter((wave) => {
      wave.front -= wave.speed * dt;
      for (const plant of this.context.plants()) {
        const { cell, burrowed } = plant;
        if (burrowed || wave.hit.includes(plant) || !occupies(wave.zombie, cell.row)) continue;
        if (cell.col > wave.from || cell.col < Math.max(wave.front, wave.end)) continue;
        wave.hit.push(plant);
        this.wound(plant, wave.damage);
      }
      return wave.front > wave.end;
    });
    for (const spot of this.slime) spot.left -= dt;
    this.slime = this.slime.filter(({ left }) => left > 0);
    this.nextSting -= dt;
    if (this.nextSting > 0) return;
    this.nextSting += SLIME_EVERY;
    for (const plant of this.context.plants()) {
      const { col, row } = plant.cell;
      const isIn = this.slime.some((spot) => spot.col === col && spot.row === row);
      if (isIn && !plant.burrowed) this.wound(plant, this.sting * SLIME_EVERY);
    }
  }

  private isFurious = ({ health, stats }: ZombieInBattle, { fury }: Boss) =>
    health <= stats.health * fury.below;

  // ---------- rastejar

  private slide(
    zombie: ZombieInBattle,
    boss: Boss,
    clocks: { attack: number; slide: number },
    dt: number,
  ) {
    if (zombie.slidingTo === null) {
      if (clocks.slide > 0) return;
      const options = [zombie.row - 1, zombie.row + 1].filter(
        (row) => row >= 0.5 && row <= this.context.grid.rows - 1.5,
      );
      clocks.slide = boss.slide.every;
      if (!options.length) return;
      zombie.slidingTo = this.context.random.pick(options);
    }
    const left = zombie.slidingTo - zombie.row;
    const step = boss.slide.speed * dt;
    if (Math.abs(left) > step) zombie.row += Math.sign(left) * step;
    else Object.assign(zombie, { row: zombie.slidingTo, slidingTo: null });
  }

  private crushUnder(zombie: ZombieInBattle, boss: Boss) {
    for (const plant of this.context.plants()) {
      const ahead = zombie.x - plant.cell.col;
      if (!occupies(zombie, plant.cell.row)) continue;
      if (ahead <= CRUSH_REACH && ahead >= -boss.length) this.crush(zombie, plant);
    }
  }

  private crush(zombie: ZombieInBattle, plant: PlantInBattle) {
    this.context.events.emit('crushed', { plantId: plant.id, zombieId: zombie.id });
    this.context.lose(plant);
  }

  private smear(zombie: ZombieInBattle, { length, slime }: Boss) {
    const { rows, cols } = this.context.grid;
    this.sting = slime.damage;
    const from = Math.max(0, Math.round(zombie.x));
    const to = Math.min(cols - 1, Math.round(zombie.x + length));
    for (let row = 0; row < rows; row++) {
      if (!occupies(zombie, row)) continue;
      for (let col = from; col <= to; col++) {
        const spot = this.slime.find((each) => each.row === row && each.col === col);
        if (spot) spot.left = slime.time;
        else this.slime.push({ row, col, left: slime.time });
      }
    }
  }

  private wound(plant: PlantInBattle, damage: number) {
    plant.health -= damage;
    const left = Math.max(0, plant.health) / plant.rules.battle.health;
    this.context.events.emit('slimed', { plantId: plant.id, left });
    if (plant.health <= 0) this.context.lose(plant);
  }

  // ---------- atacar

  /** As plantas das fileiras dele, da mais perto para a mais longe, até `reach` quadrados à frente. */
  private ahead(zombie: ZombieInBattle, x: number, reach: number) {
    return this.context
      .plants()
      .filter(({ cell }) => occupies(zombie, cell.row) && cell.col < x && x - cell.col <= reach)
      .toSorted((a, b) => b.cell.col - a.cell.col);
  }

  private startAttack(zombie: ZombieInBattle, { spit, spin }: Boss) {
    const attacks: BossPhase[] = [];
    if (this.ahead(zombie, zombie.x, spit.reach).some(({ burrowed }) => !burrowed)) {
      attacks.push('spit');
    }
    if (this.ahead(zombie, zombie.x, spin.reach).length) attacks.push('hide');
    if (!attacks.length) return;
    const phase = attacks.length > 1 ? this.context.random.pick(attacks) : attacks[0];
    this.enter(zombie, phase, phase === 'spit' ? spit.windup : spin.hide);
  }

  private enter(zombie: ZombieInBattle, phase: BossPhase, time: number, to = zombie.x) {
    zombie.act = { phase, clock: 0, time, from: zombie.x, to };
    this.context.events.emit('bossActs', { zombieId: zombie.id, phase });
  }

  private updateAct(zombie: ZombieInBattle, boss: Boss, act: BossAct, dt: number) {
    act.clock += dt;
    const k = Math.min(1, act.clock / act.time);
    if (act.phase === 'dash' || act.phase === 'hop') zombie.x = act.from + (act.to - act.from) * k;
    if (k < 1) return;
    const { spit, spin } = boss;
    switch (act.phase) {
      case 'spit': {
        const { x: from } = zombie;
        const end = from - spit.reach;
        const { speed, damage } = spit;
        this.waves.push({ zombie, from, front: from, end, speed, damage, hit: [] });
        return this.enter(zombie, 'spat', spit.rest);
      }
      case 'hide':
        return this.enter(zombie, 'rev', spin.windup);
      case 'rev': {
        const [first] = this.ahead(zombie, zombie.x, spin.reach);
        const to = first ? first.cell.col + CRUSH_REACH : zombie.x - 1;
        const time = Math.max(0.1, (zombie.x - to) / spin.speed);
        return this.enter(zombie, 'dash', time, Math.min(zombie.x, to));
      }
      case 'dash': {
        // o estouro da gosma alcança a primeira de cada fileira, a partir de onde ele saiu
        const rows = new Set<number>();
        for (const plant of this.ahead(zombie, act.from, spin.reach)) {
          if (rows.has(plant.cell.row)) continue;
          rows.add(plant.cell.row);
          this.crush(zombie, plant);
        }
        this.enter(zombie, 'hop', spin.hop, act.from);
        // no ar, só uma explosão o alcança
        zombie.jump = { from: zombie.x, to: act.from, time: spin.hop, clock: 0 };
        return;
      }
      case 'hop':
        zombie.jump = null;
        return this.enter(zombie, 'emerge', spin.rest);
      default:
        zombie.act = null;
    }
  }
}
