import { Emitter } from '@/core/Emitter';
import type { Random } from '@/core/random';
import { checkPlacement } from '../placement';
import type { Cell, GardenMap } from '../types';
import type {
  BattleEvents,
  BattleLevel,
  BattlePlantRules,
  BattleStatus,
  PlantAttack,
  PlantInBattle,
  PlantingResult,
  SunDrop,
  ZombieInBattle,
  ZombieStats,
} from './types';

/** Enquanto brota, a planta ainda não ataca. */
const SPROUTING = 1.2;
/** Segundos que um sol espera no chão antes de sumir. */
export const SUN_LIFE = 11;
/** O tiro sai da boca, um pouco à frente do centro da planta. */
const MUZZLE = 0.45;
/** Metade da largura de um zumbi. */
const ZOMBIE_REACH = 0.3;
/** Distância em que ele alcança a planta com a boca. */
const BITE_REACH = 0.6;
/** Passou daqui, chegou à casa. */
const HOME = -1.1;

/** Tempo de voo de um arremesso, conforme a distância em quadrados. */
export const lobTime = (distance: number) => 0.62 + 0.1 * Math.max(0, distance);

interface Shot {
  plantId: string;
  row: number;
  x: number;
  speed: number;
  damage: number;
}

interface Lob {
  plantId: string;
  row: number;
  x: number;
  landsIn: number;
  damage: number;
}

interface Setup {
  level: BattleLevel;
  map: GardenMap;
  findPlant(speciesId: string): BattlePlantRules;
  findZombie(id: string): ZombieStats;
  random: Random;
}

/**
 * As regras de uma fase, sem nada de 3D nem de tela. A cena chama `update` a cada quadro, escuta
 * `events` e mostra o que aconteceu; quem decide acerto, dano e vitória é sempre daqui.
 */
export class Battle {
  readonly events = new Emitter<BattleEvents>();
  readonly level: BattleLevel;
  readonly map: GardenMap;
  sun: number;
  time = 0;
  status: BattleStatus = 'playing';
  plants: PlantInBattle[] = [];
  zombies: ZombieInBattle[] = [];
  drops: SunDrop[] = [];

  private readonly setup: Setup;
  private readonly readyAt = new Map<string, number>();
  private readonly dropAges = new Map<string, number>();
  private shots: Shot[] = [];
  private lobs: Lob[] = [];
  private nextWave = 0;
  private nextSkySun: number;
  private lastRow = -1;
  private ids = 0;

  constructor(setup: Setup) {
    this.setup = setup;
    this.level = setup.level;
    this.map = setup.map;
    this.sun = setup.level.startingSun;
    this.nextSkySun = setup.level.skySun.every / 2;
  }

  // ---------- jogadas

  /** Diz se dá para plantar ali agora. Sem quadrado, confere só o sol e a recarga. */
  check(speciesId: string, cell?: Cell): PlantingResult {
    if (this.status !== 'playing' || !this.level.cards.includes(speciesId)) return 'unavailable';
    const rules = this.setup.findPlant(speciesId);
    if (this.rechargeLeft(speciesId) > 0) return 'recharging';
    if (this.sun < rules.battle.cost) return 'expensive';
    return cell ? checkPlacement(this.map, this.plants, rules, cell) : 'ok';
  }

  plant(speciesId: string, cell: Cell): PlantingResult {
    const result = this.check(speciesId, cell);
    if (result !== 'ok') return result;
    const rules = this.setup.findPlant(speciesId);
    const { cost, recharge, health, sun } = rules.battle;
    this.sun -= cost;
    this.readyAt.set(speciesId, this.time + recharge);
    const plant: PlantInBattle = {
      id: this.newId(speciesId),
      speciesId,
      cell,
      landCell: cell,
      rules,
      health,
      age: 0,
      sunIn: sun?.every ?? Infinity,
      attackIn: 0,
      windup: null,
      digesting: 0,
    };
    this.plants = [...this.plants, plant];
    this.events.emit('planted', plant);
    this.events.emit('changed', null);
    return 'ok';
  }

  collect(dropId: string) {
    const drop = this.drops.find(({ id }) => id === dropId);
    if (!drop || this.status !== 'playing') return;
    this.sun += drop.amount;
    this.removeDrop(dropId);
    this.events.emit('sunCollected', drop);
    this.events.emit('changed', null);
  }

  // ---------- consultas

  /** Segundos que faltam para a carta voltar. */
  rechargeLeft(speciesId: string) {
    return Math.max(0, (this.readyAt.get(speciesId) ?? 0) - this.time);
  }

  /** Andamento da fase, de 0 a 1. */
  get progress() {
    const last = this.level.waves.at(-1)?.at ?? 0;
    return last ? Math.min(1, this.time / last) : 1;
  }

  /** Onde o arremesso de uma planta cairia agora, já contando os passos do zumbi. */
  aim(plantId: string): { x: number; seconds: number } | null {
    const plant = this.plants.find(({ id }) => id === plantId);
    const target = plant && this.firstAhead(plant);
    if (!plant || !target) return null;
    const speed = target.eating ? 0 : target.stats.speed;
    let { x } = target;
    let seconds = 0;
    for (let i = 0; i < 4; i++) {
      seconds = lobTime(x - plant.cell.col);
      x = target.x - speed * seconds;
    }
    return { x, seconds };
  }

  // ---------- tempo

  update(dt: number) {
    if (this.status !== 'playing' || dt <= 0) return;
    this.time += dt;
    this.sendWaves();
    this.updateSun(dt);
    this.plants.forEach((plant) => this.updatePlant(plant, dt));
    this.updateShots(dt);
    this.updateLobs(dt);
    this.updateZombies(dt);
    this.checkEnd();
  }

  private sendWaves() {
    const { waves } = this.level;
    while (this.nextWave < waves.length && waves[this.nextWave].at <= this.time) {
      const wave = waves[this.nextWave++];
      if (wave.huge) this.events.emit('hugeWave', null);
      wave.zombies.forEach((id, i) => this.spawn(id, i));
    }
  }

  private spawn(kind: string, order: number) {
    const { grid } = this.map;
    const stats = this.setup.findZombie(kind);
    const zombie: ZombieInBattle = {
      id: this.newId(kind),
      stats,
      row: this.pickRow(),
      // quem entra junto não anda colado
      x: grid.cols + 0.3 + order * 0.35,
      health: stats.health,
      eating: null,
      biteIn: 0,
    };
    this.zombies.push(zombie);
    this.events.emit('spawned', zombie);
  }

  /** Sorteia uma fileira, sem repetir a anterior. */
  private pickRow() {
    const { rows } = this.map.grid;
    const options = Array.from({ length: rows }, (_, row) => row);
    const free = rows > 1 ? options.filter((row) => row !== this.lastRow) : options;
    this.lastRow = this.setup.random.pick(free);
    return this.lastRow;
  }

  private updateSun(dt: number) {
    const { skySun } = this.level;
    this.nextSkySun -= dt;
    if (this.nextSkySun <= 0) {
      this.nextSkySun += skySun.every;
      const { cols, rows } = this.map.grid;
      const { random } = this.setup;
      const cell = {
        col: Math.floor(random.next() * cols),
        row: Math.floor(random.next() * rows),
      };
      this.drop(skySun.amount, cell, 'sky');
    }
    for (const [id, age] of this.dropAges) {
      this.dropAges.set(id, age + dt);
      if (age + dt < SUN_LIFE) continue;
      this.removeDrop(id);
      this.events.emit('changed', null);
    }
  }

  private drop(amount: number, cell: Cell, from: SunDrop['from']) {
    const drop: SunDrop = { id: this.newId('sol'), amount, cell, from };
    this.drops = [...this.drops, drop];
    this.dropAges.set(drop.id, 0);
    this.events.emit('changed', null);
  }

  private removeDrop(dropId: string) {
    this.drops = this.drops.filter(({ id }) => id !== dropId);
    this.dropAges.delete(dropId);
  }

  // ---------- plantas

  private updatePlant(plant: PlantInBattle, dt: number) {
    const { sun, attack } = plant.rules.battle;
    plant.age += dt;
    if (sun) {
      plant.sunIn -= dt;
      if (plant.sunIn <= 0) {
        plant.sunIn += sun.every;
        this.drop(sun.amount, plant.cell, 'plant');
      }
    }
    if (!attack) return;
    if (plant.digesting > 0) {
      plant.digesting -= dt;
      if (plant.digesting <= 0) this.events.emit('digested', { plantId: plant.id });
      return;
    }
    plant.attackIn -= dt;
    if (plant.windup !== null) {
      plant.windup -= dt;
      if (plant.windup > 0) return;
      plant.windup = null;
      this.release(plant, attack);
    } else if (plant.age >= SPROUTING && plant.attackIn <= 0 && this.hasTarget(plant, attack)) {
      plant.windup = attack.windup;
      plant.attackIn = attack.kind === 'swallow' ? attack.rest : attack.every;
      this.events.emit('attack', { plantId: plant.id });
    }
  }

  private hasTarget(plant: PlantInBattle, attack: PlantAttack) {
    if (attack.kind === 'swallow') return !!this.withinBite(plant, attack.reach);
    return !!this.firstAhead(plant);
  }

  /** O golpe sai: o tiro parte, a alga voa ou a boca fecha. */
  private release(plant: PlantInBattle, attack: PlantAttack) {
    const { id: plantId, cell } = plant;
    if (attack.kind === 'shot') {
      const { speed, damage } = attack;
      this.shots.push({ plantId, row: cell.row, x: cell.col + MUZZLE, speed, damage });
    } else if (attack.kind === 'lob') {
      const aim = this.aim(plantId);
      if (!aim) return;
      const { damage } = attack;
      this.lobs.push({ plantId, row: cell.row, x: aim.x, landsIn: aim.seconds, damage });
    } else {
      const prey = this.withinBite(plant, attack.reach);
      if (!prey) return this.events.emit('missed', { plantId });
      plant.digesting = attack.digest;
      this.zombies = this.zombies.filter((zombie) => zombie !== prey);
      this.events.emit('caught', { plantId, zombieId: prey.id });
    }
  }

  /** O zumbi mais adiantado da fileira, já dentro do gramado e à frente da planta. */
  private firstAhead({ cell }: PlantInBattle) {
    return this.nearest(cell.row, cell.col - ZOMBIE_REACH, this.map.grid.cols - 0.2);
  }

  private withinBite({ cell }: PlantInBattle, reach: number) {
    return this.nearest(cell.row, cell.col - 0.4, cell.col + reach);
  }

  private nearest(row: number, from: number, to: number) {
    let best: ZombieInBattle | null = null;
    for (const zombie of this.zombies) {
      if (zombie.row !== row || zombie.x < from || zombie.x > to) continue;
      if (!best || zombie.x < best.x) best = zombie;
    }
    return best;
  }

  // ---------- golpes no ar

  private updateShots(dt: number) {
    this.shots = this.shots.filter((shot) => {
      const from = shot.x;
      shot.x += shot.speed * dt;
      // confere o trecho inteiro do passo, para um quadro lento não atravessar o zumbi
      const target = this.nearest(shot.row, from - ZOMBIE_REACH, shot.x + ZOMBIE_REACH);
      if (target) {
        this.events.emit('shotLanded', { plantId: shot.plantId, zombieId: target.id });
        this.hurt(target, shot.damage);
        return false;
      }
      return shot.x < this.map.grid.cols + 0.5;
    });
  }

  private updateLobs(dt: number) {
    this.lobs = this.lobs.filter((lob) => {
      lob.landsIn -= dt;
      if (lob.landsIn > 0) return true;
      const target = this.nearest(lob.row, lob.x - 0.7, lob.x + 0.7);
      if (target) this.hurt(target, lob.damage);
      return false;
    });
  }

  private hurt(zombie: ZombieInBattle, damage: number) {
    zombie.health -= damage;
    if (zombie.health > 0) return this.events.emit('zombieHurt', { zombieId: zombie.id });
    this.zombies = this.zombies.filter((other) => other !== zombie);
    this.events.emit('zombieDied', { zombieId: zombie.id });
  }

  // ---------- zumbis

  private updateZombies(dt: number) {
    for (const zombie of this.zombies) {
      const meal = this.mealOf(zombie);
      if (!meal) {
        zombie.eating = null;
        zombie.x -= zombie.stats.speed * dt;
        continue;
      }
      const { damage, every } = zombie.stats.bite;
      if (zombie.eating !== meal.id) {
        zombie.eating = meal.id;
        zombie.biteIn = every;
      }
      zombie.biteIn -= dt;
      if (zombie.biteIn > 0) continue;
      zombie.biteIn += every;
      this.bite(zombie, meal, damage);
    }
  }

  private mealOf({ row, x }: ZombieInBattle) {
    return this.plants.find(
      ({ cell }) => cell.row === row && x - cell.col <= BITE_REACH && x - cell.col >= -0.35,
    );
  }

  private bite(zombie: ZombieInBattle, plant: PlantInBattle, damage: number) {
    plant.health -= damage;
    this.events.emit('bitten', { plantId: plant.id, zombieId: zombie.id });
    if (plant.health > 0) return;
    this.plants = this.plants.filter((other) => other !== plant);
    this.events.emit('plantEaten', { plantId: plant.id });
    this.events.emit('changed', null);
  }

  private checkEnd() {
    const lost = this.zombies.some(({ x }) => x <= HOME);
    const won = this.nextWave >= this.level.waves.length && !this.zombies.length;
    if (!lost && !won) return;
    this.status = lost ? 'lost' : 'won';
    this.events.emit('finished', { won: !lost });
    this.events.emit('changed', null);
  }

  private newId(kind: string) {
    return `${kind}-b${++this.ids}`;
  }
}
