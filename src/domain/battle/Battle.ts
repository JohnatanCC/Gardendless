import { Emitter } from '@/core/Emitter';
import type { Random } from '@/core/random';
import { checkPlacement, plantAt } from '../placement';
import type { Cell, GardenMap } from '../types';
import { BossFight } from './BossFight';
import { occupies, rowGap } from './rows';
import type {
  BattleEvents,
  BattleLevel,
  BattlePlantRules,
  BattleStatus,
  BeltCard,
  Burrow,
  Chill,
  DeathCause,
  Mower,
  PlantAttack,
  PlantInBattle,
  PlantingResult,
  Rider,
  Smash,
  SunDrop,
  Trail,
  Vault,
  ZombieInBattle,
  ZombieStats,
} from './types';

/** Enquanto brota, a planta ainda não ataca. */
const SPROUTING = 1.2;
/** Quem congela serve de socorro: basta sair da terra. */
const QUICK_SPROUTING = 0.6;
/** Segundos que um sol espera no chão antes de sumir. */
export const SUN_LIFE = 11;
/** O tiro sai da boca, um pouco à frente do centro da planta. */
const MUZZLE = 0.45;
/** Metade da largura de um zumbi. */
const ZOMBIE_REACH = 0.3;
/** Distância em que ele alcança a planta com a boca. */
const BITE_REACH = 0.6;
/** Quem passou disto para trás já saiu do quadrado. */
const BEHIND = 0.5;
/** Passou daqui, chegou à casa. */
const HOME = -1.1;
/** Onde o cortador espera: já fora do gramado, antes da casa. */
const MOWER_START = -0.9;
/** Distância em que ele liga e em que derruba um zumbi. */
const MOWER_REACH = 0.35;
/** Até onde uma explosão alcança, a partir do centro do quadrado. */
const BLAST_REACH = 1.3;
/** O fogo no chão queima em golpes, um a cada tantos segundos. */
const BURN_EVERY = 0.5;
/** Segundos da queda do balão até ele se levantar e andar. */
const POP_REST = 0.9;
/** Onde o saltador cai, a partir do centro da planta saltada, e o tempo que leva para se ajeitar. */
const VAULT_LANDING = 0.7;
const VAULT_REST = 0.35;
/** Segundos que o lançado leva para se levantar, e quem lançou, para voltar a andar. */
const TOSS_REST = 0.7;
const THROW_REST = 0.6;
/** Quadrados por segundo. */
export const MOWER_SPEED = 5;

/** Tempo de voo de um arremesso, conforme a distância em quadrados. */
export const lobTime = (distance: number) => 0.62 + 0.1 * Math.max(0, distance);

type Attack<Kind extends PlantAttack['kind']> = Extract<PlantAttack, { kind: Kind }>;
/** Os golpes que têm preparo e se repetem. Quem estoura usa o dela uma vez só. */
type AimedAttack = Exclude<PlantAttack, Attack<'mine' | 'freeze' | 'drain'>>;

/** O ritmo de tudo o que ele faz: 0 congelado, 1 normal. */
export function paceOf({ frozen, chilled, chill }: ZombieInBattle) {
  if (frozen > 0) return 0;
  return chilled > 0 && chill ? chill.pace : 1;
}

/** Quem um golpe alcança: só quem está no chão, só quem voa, ou os dois. */
type Height = 'ground' | 'sky' | 'both';
const reaches = (height: Height, { flying }: ZombieInBattle) =>
  height === 'both' || flying === (height === 'sky');

/** Velocidade no ritmo normal, sem contar o frio. `boost` é a força da bandeira. */
export function strideOf({ stats, hasPole, flying, boost }: ZombieInBattle) {
  const { speed, vault, balloon } = stats;
  const own = flying && balloon ? balloon.speed : hasPole && vault ? vault.speed : speed;
  return own * (boost?.speed ?? 1);
}

/** Velocidade do zumbi agora, em quadrados por segundo. */
export const speedOf = (zombie: ZombieInBattle) => strideOf(zombie) * paceOf(zombie);

/** Um zumbi que acabou de chegar, inteiro e com tudo o que carrega. */
export const newZombie = (
  id: string,
  stats: ZombieStats,
  place: { row: number; x: number },
): ZombieInBattle => ({
  id,
  stats,
  ...place,
  health: stats.health,
  flying: !!stats.balloon,
  balloon: stats.balloon?.health ?? 0,
  boost: null,
  toughened: false,
  hasPole: !!stats.vault,
  jump: null,
  hasRider: !!stats.rider,
  throwIn: null,
  eating: null,
  biteIn: 0,
  smashIn: null,
  resting: 0,
  frozen: 0,
  chilled: 0,
  chill: null,
  act: null,
  cracks: 0,
  slidingTo: null,
});

interface Shot {
  plantId: string;
  row: number;
  x: number;
  speed: number;
  damage: number;
  /** Segundos até sair da boca. */
  leavesIn: number;
  height: Height;
  /** Passa por uma porta. */
  piercing: boolean;
  /** Quantos zumbis ainda acerta e quanto perde de dano a cada um. */
  targets: number;
  loss: number;
  /** Os que já atravessou. */
  pierced: ZombieInBattle[];
  /** O frio que ele leva e, se está carregado, os segundos que congela. */
  chill: Chill | null;
  hold: number;
}

/** Uma fileira em chamas. A frente do fogo corre com o tiro que o deixou, e cada ponto apaga `time` segundos depois. */
interface Fire extends Trail {
  row: number;
  from: number;
  speed: number;
  age: number;
}

interface Lob {
  plantId: string;
  row: number;
  x: number;
  landsIn: number;
  damage: number;
}

/** O próximo ataque desta planta sai carregado. */
const isCharged = ({ volleys }: PlantInBattle, attack: PlantAttack) =>
  attack.kind === 'shot' && !!attack.charge && volleys >= attack.charge.after;

/** O dano de um golpe que perfura: a concha do chefão é mais fraca contra ele. */
const piercedBy = ({ stats }: ZombieInBattle, damage: number) =>
  damage * (stats.boss?.pierced ?? 1);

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
  /** As plantas que podem ser usadas nesta partida. */
  cards: readonly string[];
  /** O que está na esteira, da mais antiga para a mais nova. */
  belt: readonly BeltCard[] = [];
  plants: PlantInBattle[] = [];
  zombies: ZombieInBattle[] = [];
  drops: SunDrop[] = [];
  /** Os que ainda não foram usados e os que estão atravessando o gramado. */
  mowers: Mower[];

  private readonly setup: Setup;
  private readonly readyAt = new Map<string, number>();
  private readonly dropAges = new Map<string, number>();
  private shots: Shot[] = [];
  private lobs: Lob[] = [];
  private fires: Fire[] = [];
  private readonly boss: BossFight;
  private nextWave = 0;
  private nextSkySun: number;
  private nextCard = 0;
  private lastRow = -1;
  private ids = 0;

  constructor(setup: Setup) {
    this.setup = setup;
    this.level = setup.level;
    this.map = setup.map;
    this.sun = setup.level.startingSun;
    this.cards = setup.level.slots ? [] : setup.level.cards;
    if (setup.level.slots) this.status = 'choosing';
    this.mowers = Array.from({ length: setup.map.grid.rows }, (_, row) => ({
      row,
      x: MOWER_START,
      running: false,
    }));
    this.nextSkySun = setup.level.skySun.every / 2;
    this.boss = new BossFight({
      events: this.events,
      random: setup.random,
      grid: setup.map.grid,
      plants: () => this.plants,
      lose: (plant) => this.lose(plant),
    });
  }

  // ---------- jogadas

  /** Começa a fase com as plantas escolhidas. Uma escolha que não vale é ignorada. */
  begin(cards: readonly string[]) {
    const { slots = 0, cards: offered } = this.level;
    const valid =
      cards.length > 0 &&
      cards.length <= slots &&
      new Set(cards).size === cards.length &&
      cards.every((id) => offered.includes(id));
    if (this.status !== 'choosing' || !valid) return;
    this.cards = [...cards];
    this.status = 'playing';
    this.events.emit('changed', null);
  }

  /** Diz se dá para plantar ali agora. Sem quadrado, confere só o sol e a recarga. */
  check(speciesId: string, cell?: Cell): PlantingResult {
    const { conveyor } = this.level;
    const offered = conveyor
      ? this.belt.some((card) => card.speciesId === speciesId)
      : this.cards.includes(speciesId);
    if (this.status !== 'playing' || !offered) return 'unavailable';
    const rules = this.setup.findPlant(speciesId);
    if (!conveyor && this.rechargeLeft(speciesId) > 0) return 'recharging';
    if (!conveyor && this.sun < rules.battle.cost) return 'expensive';
    return cell ? checkPlacement(this.map, this.plants, rules, cell) : 'ok';
  }

  plant(speciesId: string, cell: Cell): PlantingResult {
    const result = this.check(speciesId, cell);
    if (result !== 'ok') return result;
    const rules = this.setup.findPlant(speciesId);
    const { cost, recharge, health, sun } = rules.battle;
    if (this.level.conveyor) {
      const used = this.belt.find((card) => card.speciesId === speciesId);
      this.belt = this.belt.filter((card) => card !== used);
    } else {
      this.sun -= cost;
      this.readyAt.set(speciesId, this.time + recharge);
    }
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
      aimsHigh: false,
      burrowed: false,
      stabIn: 0,
      calmFor: 0,
      absorbed: 0,
      hauntedFor: null,
      volleys: 0,
    };
    this.plants = [...this.plants, plant];
    this.events.emit('planted', plant);
    this.events.emit('changed', null);
    return 'ok';
  }

  /** A pá: arranca a planta do quadrado, sem devolver o sol. Devolve `false` se não havia nenhuma. */
  dig(cell: Cell) {
    const plant = this.status === 'playing' ? plantAt(this.plants, cell) : undefined;
    if (!plant) return false;
    this.plants = this.plants.filter((other) => other !== plant);
    this.events.emit('dugUp', { plantId: plant.id, cell });
    this.events.emit('changed', null);
    return true;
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

  /** A gosma que ainda está no chão. */
  get slime() {
    return this.boss.slime;
  }

  zombieStats(id: string) {
    return this.setup.findZombie(id);
  }

  /** Onde o arremesso de uma planta cairia agora, já contando os passos do zumbi. `high`: ele está voando. */
  aim(plantId: string): { x: number; seconds: number; high: boolean } | null {
    const plant = this.plants.find(({ id }) => id === plantId);
    const target = plant && this.firstAhead(plant, 'both');
    if (!plant || !target) return null;
    const speed = target.eating || target.act ? 0 : speedOf(target);
    let { x } = target;
    let seconds = 0;
    for (let i = 0; i < 4; i++) {
      seconds = lobTime(x - plant.cell.col);
      x = target.x - speed * seconds;
    }
    return { x, seconds, high: target.flying };
  }

  // ---------- tempo

  update(dt: number) {
    if (this.status !== 'playing' || dt <= 0) return;
    this.time += dt;
    this.sendWaves();
    this.updateSun(dt);
    this.updateBelt(dt);
    this.plants.forEach((plant) => this.updatePlant(plant, dt));
    this.updateShots(dt);
    this.updateLobs(dt);
    this.updateFires(dt);
    this.boss.updateSlime(dt);
    this.updateZombies(dt);
    this.updateMowers(dt);
    this.checkEnd();
  }

  private sendWaves() {
    const { waves } = this.level;
    while (this.nextWave < waves.length && waves[this.nextWave].at <= this.time) {
      const wave = waves[this.nextWave++];
      if (wave.huge) {
        const last = !waves.slice(this.nextWave).some(({ huge }) => huge);
        this.events.emit('hugeWave', { last });
      }
      wave.zombies.forEach((id, i) => this.spawn(id, i));
    }
  }

  private spawn(kind: string, order: number) {
    const { grid } = this.map;
    const stats = this.setup.findZombie(kind);
    const zombie = newZombie(this.newId(kind), stats, {
      row: stats.boss ? this.boss.pickRow() : this.pickRow(),
      // quem entra junto não anda colado. O chefão, lento como é, entra na frente
      x: grid.cols + 0.3 + (stats.boss ? 0 : order * 0.35),
    });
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
    const { skySun, conveyor } = this.level;
    this.nextSkySun -= dt;
    if (!conveyor && this.nextSkySun <= 0) {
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

  private updateBelt(dt: number) {
    const { conveyor } = this.level;
    // cheia, ela para e espera abrir lugar
    if (!conveyor || this.belt.length >= conveyor.capacity) return;
    this.nextCard -= dt;
    if (this.nextCard > 0) return;
    this.nextCard += conveyor.every;
    const speciesId = this.setup.random.pick(conveyor.cards);
    this.belt = [...this.belt, { id: this.newId('carta'), speciesId }];
    this.events.emit('changed', null);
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
    const { sun, attack, burrow } = plant.rules.battle;
    plant.age += dt;
    if (sun) {
      const before = plant.sunIn;
      plant.sunIn -= dt;
      if (sun.windup && before > sun.windup && plant.sunIn <= sun.windup) {
        this.events.emit('sunComing', { plantId: plant.id });
      }
      if (plant.sunIn <= 0) {
        plant.sunIn += sun.every;
        this.drop(sun.amount, plant.cell, 'plant');
      }
    }
    if (burrow && this.updateBurrow(plant, burrow, dt)) return;
    if (!attack) return;
    if (attack.kind === 'mine') return this.updateMine(plant, attack, dt);
    if (attack.kind === 'freeze') return this.updateFreeze(plant, attack, dt);
    if (attack.kind === 'drain') return this.updateDrain(plant, attack, dt);
    if (attack.kind === 'shot' && attack.sky) this.aimAt(plant, !!this.firstAhead(plant, 'sky'));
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
      this.events.emit('attack', { plantId: plant.id, charged: isCharged(plant, attack) });
    }
  }

  private aimAt(plant: PlantInBattle, high: boolean) {
    if (plant.aimsHigh === high) return;
    plant.aimsHigh = high;
    this.events.emit('aimed', { plantId: plant.id, high });
  }

  /** Entra e sai da terra, e fere quem está em cima. Devolve se ela está enterrada. */
  private updateBurrow(plant: PlantInBattle, burrow: Burrow, dt: number) {
    const { id: plantId, cell } = plant;
    const above = this.zombies.filter(
      (zombie) =>
        !zombie.flying &&
        !zombie.jump &&
        occupies(zombie, cell.row) &&
        Math.abs(zombie.x - cell.col) <= burrow.reach,
    );
    if (!plant.burrowed) {
      if (!above.length || plant.age < SPROUTING) return false;
      this.aimAt(plant, false);
      Object.assign(plant, { burrowed: true, stabIn: burrow.every, calmFor: 0, windup: null });
      this.events.emit('burrowed', { plantId });
      return true;
    }
    plant.calmFor = above.length ? 0 : plant.calmFor + dt;
    if (plant.calmFor >= burrow.calm) {
      plant.burrowed = false;
      this.events.emit('surfaced', { plantId });
      return false;
    }
    plant.stabIn -= dt;
    if (plant.stabIn > 0) return true;
    plant.stabIn += burrow.every;
    if (!above.length) return true;
    this.events.emit('stabbed', { plantId });
    above.forEach((zombie) => this.hurt(zombie, piercedBy(zombie, burrow.damage)));
    return true;
  }

  private updateMine(plant: PlantInBattle, mine: Attack<'mine'>, dt: number) {
    const { id: plantId, age } = plant;
    if (age < mine.arming) return;
    if (age - dt < mine.arming) this.events.emit('armed', { plantId });
    if (plant.windup === null) {
      if (!this.withinBite(plant, mine.reach)) return;
      plant.windup = mine.windup;
      this.events.emit('attack', { plantId });
      return;
    }
    plant.windup -= dt;
    if (plant.windup <= 0) this.explode(plant, mine.damage);
  }

  /** Espera alguém chegar, estoura e congela todos os do quadrado. */
  private updateFreeze(plant: PlantInBattle, ice: Attack<'freeze'>, dt: number) {
    const { row, col } = plant.cell;
    // quem ainda tem a vara vai saltar por cima, e no ar o frio não pega
    const near = this.zombies.filter(
      (zombie) =>
        !zombie.flying &&
        !zombie.jump &&
        occupies(zombie, row) &&
        zombie.x >= col - BEHIND &&
        zombie.x <= col + ice.reach,
    );
    if (plant.windup === null) {
      if (plant.age < QUICK_SPROUTING || !near.some(({ hasPole }) => !hasPole)) return;
      plant.windup = ice.windup;
      this.events.emit('attack', { plantId: plant.id });
      return;
    }
    plant.windup -= dt;
    if (plant.windup > 0) return;
    this.burst(plant);
    for (const zombie of near) this.cool(zombie, ice.chill, ice.hold);
    this.events.emit('changed', null);
  }

  /** Suga quem está à frente até encher ou até o tempo dela acabar, e explode. */
  private updateDrain(plant: PlantInBattle, ghost: Attack<'drain'>, dt: number) {
    const { id: plantId } = plant;
    if (plant.windup !== null) {
      plant.windup -= dt;
      if (plant.windup <= 0) this.haunt(plant, ghost);
      return;
    }
    const { row, col } = plant.cell;
    const near = this.zombies.filter(
      (zombie) =>
        !zombie.flying &&
        !zombie.jump &&
        occupies(zombie, row) &&
        zombie.x >= col - BEHIND &&
        zombie.x <= col + ghost.reach,
    );
    if (plant.hauntedFor === null) {
      if (plant.age < SPROUTING || !near.length) return;
      plant.hauntedFor = 0;
    }
    const before = plant.hauntedFor;
    plant.hauntedFor += dt;
    plant.attackIn = Math.max(0, plant.attackIn - dt);
    if (near.length && plant.attackIn <= 0) {
      plant.attackIn = ghost.every;
      for (const { health } of near) plant.absorbed += Math.min(ghost.damage, health);
      const full = Math.min(1, plant.absorbed / ghost.capacity);
      this.events.emit('drained', { plantId, zombieIds: near.map(({ id }) => id), full });
      for (const zombie of near) this.hurt(zombie, ghost.damage, 'drain');
    }
    const isFull = plant.absorbed >= ghost.capacity;
    if (!isFull && before < ghost.patience && plant.hauntedFor >= ghost.patience) {
      this.events.emit('fading', { plantId });
    }
    if (!isFull && plant.hauntedFor < ghost.patience + ghost.fuse) return;
    plant.windup = ghost.windup;
    this.events.emit('attack', { plantId });
  }

  /** Explode em volta, com a força da vida que juntou. Nem a porta segura. */
  private haunt(plant: PlantInBattle, { blast, capacity }: Attack<'drain'>) {
    const { row, col } = plant.cell;
    const damage = blast.damage * Math.min(1, plant.absorbed / capacity);
    this.burst(plant);
    this.zombies
      .filter(({ flying }) => !flying)
      .filter((zombie) => rowGap(zombie, row) <= 1 && Math.abs(zombie.x - col) <= blast.reach)
      .forEach((zombie) => this.hurt(zombie, damage, 'blast'));
    this.events.emit('changed', null);
  }

  /** A planta estoura e some. */
  private burst(plant: PlantInBattle) {
    this.plants = this.plants.filter((other) => other !== plant);
    this.events.emit('exploded', { plantId: plant.id });
  }

  private explode(plant: PlantInBattle, damage: number) {
    const { row, col } = plant.cell;
    this.burst(plant);
    this.zombies
      .filter(({ flying, stats }) => !flying && !stats.shield)
      .filter((zombie) => occupies(zombie, row) && Math.abs(zombie.x - col) <= BLAST_REACH)
      .forEach((zombie) => this.hurt(zombie, damage, 'blast'));
    this.events.emit('changed', null);
  }

  private hasTarget(plant: PlantInBattle, attack: AimedAttack) {
    if (attack.kind === 'swallow') return !!this.withinBite(plant, attack.reach);
    return !!this.firstAhead(plant, this.heightOf(plant, attack));
  }

  /** Onde o golpe desta planta acerta agora. */
  private heightOf(plant: PlantInBattle, attack: AimedAttack): Height {
    if (attack.kind === 'lob' || (attack.kind === 'shot' && attack.tall)) return 'both';
    return plant.aimsHigh ? 'sky' : 'ground';
  }

  /** O golpe sai: o tiro parte, a alga voa ou a boca fecha. */
  private release(plant: PlantInBattle, attack: AimedAttack) {
    const { id: plantId, cell } = plant;
    if (attack.kind === 'shot') {
      const { speed, damage, volley = { shots: 1, gap: 0 } } = attack;
      const pierce = attack.pierce ?? { targets: 1, loss: 0 };
      const height = this.heightOf(plant, attack);
      const from = { row: cell.row, x: cell.col + MUZZLE, height };
      const ice = isCharged(plant, attack) ? attack.charge : null;
      plant.volleys = ice ? 0 : plant.volleys + 1;
      const cold = { chill: ice?.chill ?? attack.chill ?? null, hold: ice?.hold ?? 0 };
      const shot = {
        plantId,
        ...from,
        speed,
        damage,
        piercing: !!attack.pierce,
        ...pierce,
        ...cold,
      };
      for (let i = 0; i < volley.shots; i++) {
        this.shots.push({ ...shot, leavesIn: i * volley.gap, pierced: [] });
      }
      if (attack.trail) {
        this.fires.push({ ...attack.trail, row: cell.row, from: from.x, speed, age: 0 });
      }
    } else if (attack.kind === 'lob') {
      const aim = this.aim(plantId);
      if (!aim) return;
      const { damage } = attack;
      this.lobs.push({ plantId, row: cell.row, x: aim.x, landsIn: aim.seconds, damage });
    } else {
      const prey = this.withinBite(plant, attack.reach);
      if (!prey) return this.events.emit('missed', { plantId });
      if (prey.stats.tooBig) {
        this.events.emit('missed', { plantId });
        return this.hurt(prey, attack.bite);
      }
      plant.digesting = attack.digest;
      this.zombies = this.zombies.filter((zombie) => zombie !== prey);
      this.events.emit('caught', { plantId, zombieId: prey.id });
    }
  }

  /** O zumbi mais adiantado da fileira, já dentro do gramado e à frente da planta. */
  private firstAhead({ cell }: PlantInBattle, height: Height) {
    const { cols } = this.map.grid;
    return this.nearest(cell.row, cell.col - ZOMBIE_REACH, cols - 0.2, height);
  }

  /** Quem uma boca ou uma mina alcança. */
  private withinBite({ cell }: PlantInBattle, reach: number) {
    const shielded = this.zombies.filter(({ stats }) => stats.shield);
    return this.nearest(cell.row, cell.col - 0.4, cell.col + reach, 'ground', shielded);
  }

  /** O mais adiantado de um trecho, entre os que o golpe alcança. No salto, ninguém. */
  private nearest(
    row: number,
    from: number,
    to: number,
    height: Height,
    except: ZombieInBattle[] = [],
  ) {
    let best: ZombieInBattle | null = null;
    for (const zombie of this.zombies) {
      if (!occupies(zombie, row) || zombie.x < from || zombie.x > to) continue;
      if (zombie.jump || !reaches(height, zombie) || except.includes(zombie)) continue;
      if (!best || zombie.x < best.x) best = zombie;
    }
    return best;
  }

  // ---------- golpes no ar

  private updateShots(dt: number) {
    this.shots = this.shots.filter((shot) => {
      const flying = Math.min(dt, dt - shot.leavesIn);
      if (shot.leavesIn > 0) {
        // quem foi comida no meio da rajada não atira mais
        if (!this.plants.some(({ id }) => id === shot.plantId)) return false;
        shot.leavesIn = Math.max(0, shot.leavesIn - dt);
        if (flying <= 0) return true;
      }
      const from = shot.x;
      shot.x += shot.speed * flying;
      // confere o trecho inteiro do passo, para um quadro lento não atravessar o zumbi
      const near = [from - ZOMBIE_REACH, shot.x + ZOMBIE_REACH] as const;
      let target: ZombieInBattle | null;
      while ((target = this.nearest(shot.row, ...near, shot.height, shot.pierced))) {
        const blocked = !!target.stats.shield && !shot.piercing;
        const stops = --shot.targets <= 0 || blocked;
        this.events.emit('shotLanded', { plantId: shot.plantId, zombieId: target.id, stops });
        if (blocked) this.events.emit('blocked', { zombieId: target.id });
        else {
          this.hurt(target, shot.piercing ? piercedBy(target, shot.damage) : shot.damage);
          if (shot.chill) this.cool(target, shot.chill, shot.hold);
        }
        if (stops) return false;
        shot.damage -= shot.loss;
        shot.pierced.push(target);
      }
      return shot.x < this.map.grid.cols + 0.5;
    });
  }

  private updateLobs(dt: number) {
    this.lobs = this.lobs.filter((lob) => {
      lob.landsIn -= dt;
      if (lob.landsIn > 0) return true;
      const target = this.nearest(lob.row, lob.x - 0.7, lob.x + 0.7, 'both');
      if (target) this.hurt(target, lob.damage);
      return false;
    });
  }

  private updateFires(dt: number) {
    const end = this.map.grid.cols + 0.5;
    this.fires = this.fires.filter((fire) => {
      const { row, from, speed, time, damage } = fire;
      const before = Math.floor(fire.age / BURN_EVERY);
      fire.age += dt;
      const front = Math.min(end, from + speed * fire.age);
      // começa no quadrado dela, e não queima quem ficou atrás
      const back = Math.max(from - MUZZLE, from + speed * (fire.age - time));
      for (let i = before; i < Math.floor(fire.age / BURN_EVERY); i++) {
        this.zombies
          .filter(({ flying, jump }) => !flying && !jump)
          .filter((zombie) => occupies(zombie, row) && zombie.x > back && zombie.x <= front)
          .forEach((zombie) => this.hurt(zombie, damage * BURN_EVERY, 'burn'));
      }
      return back < end;
    });
  }

  /** Congela por `hold` segundos e deixa gelado. Um frio nunca encurta outro, e o chefão não chega a congelar. */
  private cool(zombie: ZombieInBattle, chill: Chill, hold: number) {
    if (!zombie.stats.boss) zombie.frozen = Math.max(zombie.frozen, hold);
    zombie.chilled = Math.max(zombie.chilled, chill.time);
    zombie.chill = chill;
  }

  private hurt(zombie: ZombieInBattle, damage: number, cause: DeathCause = 'hit') {
    if (zombie.flying) {
      zombie.balloon -= damage;
      if (zombie.balloon > 0) {
        this.events.emit('balloonHurt', { zombieId: zombie.id });
        return;
      }
      Object.assign(zombie, { flying: false, resting: POP_REST });
      this.events.emit('popped', { zombieId: zombie.id });
      return;
    }
    zombie.health -= damage;
    if (zombie.health > 0) {
      this.events.emit('zombieHurt', { zombieId: zombie.id, cause });
      if (zombie.stats.boss) this.boss.wear(zombie, zombie.stats.boss);
    } else this.kill(zombie, cause);
  }

  private kill(zombie: ZombieInBattle, cause: DeathCause) {
    this.zombies = this.zombies.filter((other) => other !== zombie);
    this.events.emit('zombieDied', { zombieId: zombie.id, cause });
  }

  // ---------- zumbis

  /** Diz quem está perto de uma bandeira agora. Quem a carrega não se fortalece. */
  private updateRally() {
    const bearers = this.zombies.filter(({ stats }) => stats.rally);
    for (const zombie of this.zombies) {
      const bearer = bearers.find(
        ({ row, x, stats }) =>
          Math.abs(row - zombie.row) <= 1 && Math.abs(x - zombie.x) <= stats.rally!.reach,
      );
      const { rally, boss } = zombie.stats;
      zombie.boost = (!rally && !boss && bearer?.stats.rally) || null;
      if (!zombie.boost || zombie.toughened) continue;
      const { health } = zombie.stats;
      zombie.health += health * zombie.boost.health - health;
      zombie.toughened = true;
    }
  }

  /** O gelo derrete e depois o frio passa. Devolve quanto tempo passou para ele, no ritmo de agora. */
  private thaw(zombie: ZombieInBattle, dt: number) {
    const own = dt * paceOf(zombie);
    if (zombie.frozen > 0) zombie.frozen = Math.max(0, zombie.frozen - dt);
    else if (zombie.chilled > 0) zombie.chilled = Math.max(0, zombie.chilled - dt);
    return own;
  }

  private updateZombies(seconds: number) {
    this.updateRally();
    for (const zombie of this.zombies) {
      const { smash, bite, vault, rider, boss } = zombie.stats;
      const dt = this.thaw(zombie, seconds);
      if (!dt) continue;
      if (boss) {
        this.boss.update(zombie, boss, dt);
        continue;
      }
      if (zombie.flying) {
        zombie.x -= strideOf(zombie) * dt;
        continue;
      }
      if (zombie.jump) {
        this.updateJump(zombie, zombie.jump, dt);
        continue;
      }
      if (zombie.resting > 0) {
        zombie.resting -= dt;
        continue;
      }
      if (rider && zombie.hasRider && this.updateThrow(zombie, rider, dt)) continue;
      if (smash) {
        this.updateSmash(zombie, smash, dt);
        continue;
      }
      if (vault && zombie.hasPole && this.startJump(zombie, vault)) continue;
      const meal = this.mealOf(zombie, BITE_REACH);
      if (!meal) {
        zombie.eating = null;
        zombie.x -= strideOf(zombie) * dt;
        continue;
      }
      const { damage, every } = bite;
      if (zombie.eating !== meal.id) {
        zombie.eating = meal.id;
        zombie.biteIn = every;
      }
      zombie.biteIn -= dt;
      if (zombie.biteIn > 0) continue;
      zombie.biteIn += every;
      this.bite(zombie, meal, damage * (zombie.boost?.damage ?? 1));
    }
  }

  private startJump(zombie: ZombieInBattle, vault: Vault) {
    const plant = this.mealOf(zombie, vault.reach);
    if (!plant) return false;
    const to = plant.cell.col - VAULT_LANDING;
    zombie.jump = { from: zombie.x, to, time: vault.time, clock: 0 };
    this.events.emit('vaulting', { zombieId: zombie.id });
    return true;
  }

  private updateJump(
    zombie: ZombieInBattle,
    jump: NonNullable<ZombieInBattle['jump']>,
    dt: number,
  ) {
    jump.clock += dt;
    const k = Math.min(1, jump.clock / jump.time);
    zombie.x = jump.from + (jump.to - jump.from) * k;
    if (k < 1) return;
    const resting = zombie.hasPole ? VAULT_REST : TOSS_REST;
    Object.assign(zombie, { jump: null, hasPole: false, resting });
  }

  /** Ferido, para e lança quem leva nas costas. Um golpe que já começou termina antes. */
  private updateThrow(zombie: ZombieInBattle, rider: Rider, dt: number) {
    const { id: zombieId, row, x } = zombie;
    if (zombie.smashIn !== null) return false;
    if (zombie.throwIn === null) {
      if (zombie.health > zombie.stats.health * rider.below) return false;
      zombie.throwIn = rider.windup;
      this.events.emit('throwing', { zombieId });
    }
    zombie.throwIn -= dt;
    if (zombie.throwIn > 0) return true;
    Object.assign(zombie, { hasRider: false, throwIn: null, resting: THROW_REST });
    const thrown = newZombie(this.newId(rider.zombie), this.setup.findZombie(rider.zombie), {
      row,
      x,
    });
    // perto da casa o voo é mais curto: ele nunca cai fora do gramado
    const to = Math.min(x, Math.max(0, x - rider.ahead));
    thrown.jump = { from: x, to, time: rider.flight, clock: 0 };
    this.zombies.push(thrown);
    this.events.emit('spawned', thrown);
    this.events.emit('thrown', { zombieId, riderId: thrown.id });
    return true;
  }

  /** Ergue, bate e descansa. Quem sai do lugar a tempo escapa do golpe. */
  private updateSmash(zombie: ZombieInBattle, smash: Smash, dt: number) {
    const { id: zombieId } = zombie;
    const target = this.mealOf(zombie, smash.reach);
    if (zombie.smashIn === null) {
      if (!target) {
        zombie.x -= strideOf(zombie) * dt;
        return;
      }
      Object.assign(zombie, { eating: target.id, smashIn: smash.windup });
      this.events.emit('smashing', { zombieId });
      return;
    }
    zombie.smashIn -= dt;
    if (zombie.smashIn > 0) return;
    Object.assign(zombie, { eating: null, smashIn: null, resting: smash.rest });
    this.events.emit('smashed', { zombieId, plantId: target?.id ?? null });
    if (target) this.lose(target);
  }

  private mealOf({ row, x }: ZombieInBattle, reach: number) {
    return this.plants.find(
      ({ cell, burrowed }) =>
        !burrowed && cell.row === row && x - cell.col <= reach && x - cell.col >= -0.35,
    );
  }

  private bite(zombie: ZombieInBattle, plant: PlantInBattle, damage: number) {
    plant.health -= damage;
    const left = Math.max(0, plant.health) / plant.rules.battle.health;
    this.events.emit('bitten', { plantId: plant.id, zombieId: zombie.id, left });
    if (plant.health <= 0) this.lose(plant);
  }

  private lose(plant: PlantInBattle) {
    this.plants = this.plants.filter((other) => other !== plant);
    this.events.emit('plantEaten', { plantId: plant.id });
    this.events.emit('changed', null);
  }

  // ---------- cortadores de grama

  private updateMowers(dt: number) {
    this.mowers = this.mowers.filter((mower) => {
      if (mower.running) mower.x += MOWER_SPEED * dt;
      const reached = this.zombies.filter(
        (zombie) =>
          !zombie.flying &&
          !zombie.jump &&
          occupies(zombie, mower.row) &&
          zombie.x <= mower.x + MOWER_REACH,
      );
      if (reached.length && !mower.running) {
        mower.running = true;
        this.events.emit('mowerStarted', mower);
      }
      for (const zombie of reached) {
        const { boss } = zombie.stats;
        if (!boss) this.kill(zombie, 'mower');
        else if (!mower.struck) {
          // passa por ele uma vez só e nunca o derruba
          mower.struck = true;
          this.hurt(zombie, Math.min(boss.mowed, Math.max(0, zombie.health - 1)), 'mower');
        }
      }
      return mower.x < this.map.grid.cols + 0.5;
    });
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
