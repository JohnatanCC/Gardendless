import { describe, expect, it } from 'vitest';
import { createRandom } from '@/core/random';
import { Battle } from './Battle';
import type { BattlePlantRules, Boss, PlantAttack, PlantStats, ZombieStats } from './types';

const rules: Boss = {
  length: 1.5,
  every: 8,
  spit: { reach: 4, damage: 120, windup: 1, speed: 6, rest: 1 },
  spin: { reach: 5, hide: 0.5, windup: 1, speed: 9, hop: 1, rest: 0.5 },
  slide: { every: 1000, speed: 0.5 },
  slime: { damage: 20, time: 5 },
  fury: { below: 0.2, pace: 2 },
  cracks: [0.75, 0.5, 0.25],
  pierced: 2,
  mowed: 300,
};
const boss = (changes: Partial<Boss> = {}): ZombieStats => ({
  id: 'chefe',
  name: 'Chefe',
  health: 1000,
  speed: 0.1,
  tooBig: true,
  boss: { ...rules, ...changes },
});
/** Um chefão que nunca ataca, para ver o resto em paz. */
const calm = boss({
  every: 1000,
  spit: { ...rules.spit, reach: 0 },
  spin: { ...rules.spin, reach: 0 },
});
const spitter = boss({ spin: { ...rules.spin, reach: 0 } });
const spinner = boss({ spit: { ...rules.spit, reach: 0 } });
const walker: ZombieStats = {
  id: 'zumbi',
  name: 'Zumbi',
  health: 1000,
  speed: 0.2,
  bite: { damage: 50, every: 0.5 },
};

const chill = { pace: 0.5, time: 4 };
const shot = { kind: 'shot', damage: 20, every: 1, windup: 0.2, speed: 6 } as const;
const attacks: Record<string, PlantAttack | undefined> = {
  muro: undefined,
  tiro: shot,
  espinho: { ...shot, pierce: { targets: 3, loss: 0 } },
  frio: { ...shot, chill, charge: { after: 3, hold: 6, chill: { pace: 0.5, time: 10 } } },
  gelo: { kind: 'freeze', windup: 0.1, reach: 0.75, hold: 6, chill },
  boca: { kind: 'swallow', reach: 1.1, windup: 0.3, digest: 40, rest: 2, bite: 60 },
};
const plantRules = (id: string, battle: Partial<PlantStats> = {}): BattlePlantRules => ({
  id,
  name: id,
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  battle: { cost: 0, recharge: 0, health: 300, attack: attacks[id], ...battle },
});

function start(stats: ZombieStats, { x = 8, row = 1.5 } = {}) {
  const battle = new Battle({
    level: {
      id: 'teste',
      name: 'Teste',
      scenarioId: '',
      cards: Object.keys(attacks),
      startingSun: 1000,
      skySun: { amount: 25, every: 1000 },
      waves: [{ at: 0.01, zombies: [stats.id] }],
    },
    map: { grid: { cols: 9, rows: 5, tile: 1.3 }, water: [] },
    findPlant: (id) => plantRules(id),
    findZombie: () => stats,
    random: createRandom(1),
  });
  battle.update(0.02);
  const [zombie] = battle.zombies;
  Object.assign(zombie, { x, row: stats.boss ? row : 1 });
  return { battle, zombie };
}
function run(battle: Battle, seconds: number, dt = 1 / 60) {
  for (let left = seconds; left > 1e-9; left -= dt) battle.update(Math.min(dt, left));
}
const alive = (battle: Battle) => battle.plants.map(({ cell }) => `${cell.row}-${cell.col}`);

describe('chefão', () => {
  it('entra entre duas fileiras, à frente de quem vem com ele', () => {
    const { battle } = start(calm);
    expect(battle.zombies[0].row % 1).toBe(0.5);
  });

  it('esmaga o que está nas duas fileiras e poupa as outras', () => {
    const { battle } = start(calm, { x: 5.6 });
    for (const row of [0, 1, 2, 3]) battle.plant('muro', { row, col: 5 });
    run(battle, 2);
    expect(alive(battle)).toEqual(['0-5', '3-5']);
  });

  it('esmaga até quem está embaixo da terra', () => {
    const { battle } = start(calm, { x: 5.6 });
    battle.plant('muro', { row: 1, col: 5 });
    battle.plants[0].burrowed = true;
    run(battle, 2);
    expect(battle.plants).toHaveLength(0);
  });

  it('deixa gosma que fere aos poucos e seca', () => {
    const { battle, zombie } = start(calm, { x: 5 });
    run(battle, 0.5);
    expect(battle.slime.map(({ row }) => row)).toContain(2);
    zombie.x = 2;
    battle.plant('muro', { row: 1, col: 6 });
    run(battle, 10);
    expect(battle.plants[0].health).toBeGreaterThan(300 - 20 * 6);
    expect(battle.plants[0].health).toBeLessThan(300 - 20 * 3);
    expect(battle.slime.some(({ col }) => col === 6)).toBe(false);
  });

  it('muda de par de fileiras sem sair do gramado', () => {
    const { battle, zombie } = start(boss({ slide: { every: 2, speed: 1 } }), { row: 0.5 });
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      run(battle, 1);
      if (zombie.slidingTo === null) seen.add(zombie.row);
      zombie.x = 8;
    }
    expect(seen.size).toBeGreaterThan(1);
    expect([...seen].every((row) => [0.5, 1.5, 2.5, 3.5].includes(row))).toBe(true);
  });

  it('o cuspe fere 4 quadrados das duas fileiras, sem matar', () => {
    const { battle } = start(spitter);
    for (const col of [3, 4, 7]) battle.plant('muro', { row: 2, col });
    battle.plant('muro', { row: 1, col: 5 });
    battle.plant('muro', { row: 3, col: 5 });
    run(battle, 6.5);
    const health = Object.fromEntries(
      battle.plants.map(({ cell, health }) => [`${cell.row}-${cell.col}`, health]),
    );
    expect(health).toEqual({ '2-3': 300, '2-4': 180, '2-7': 180, '1-5': 180, '3-5': 300 });
  });

  it('o giro esmaga a primeira de cada fileira e volta ao lugar', () => {
    const { battle, zombie } = start(spinner);
    for (const col of [4, 6]) battle.plant('muro', { row: 1, col });
    for (const col of [3, 5]) battle.plant('muro', { row: 2, col });
    const phases: string[] = [];
    battle.events.on('bossActs', ({ phase }) => phases.push(phase));
    run(battle, 7);
    expect(phases).toEqual(['hide', 'rev', 'dash', 'hop', 'emerge']);
    expect(alive(battle)).toEqual(['1-4', '2-3']);
    expect(zombie.x).toBeGreaterThan(7.3);
    expect(zombie.act).toBeNull();
    expect(zombie.jump).toBeNull();
  });

  it('com pouca vida, ataca mais depressa', () => {
    const attacksIn = (health: number) => {
      const { battle, zombie } = start(spitter);
      zombie.health = health;
      let count = 0;
      battle.events.on('bossActs', ({ phase }) => phase === 'spit' && count++);
      for (let i = 0; i < 40; i++) {
        if (!battle.plants.length) battle.plant('muro', { row: 1, col: 5 });
        battle.plants[0].health = 300;
        zombie.x = 8;
        run(battle, 1);
      }
      return count;
    };
    expect(attacksIn(150)).toBeGreaterThan(attacksIn(900) * 1.6);
  });

  it('racha em etapas, e cada uma só uma vez', () => {
    const { battle } = start(calm);
    const stages: number[] = [];
    let furies = 0;
    battle.events.on('cracked', ({ stage }) => stages.push(stage));
    battle.events.on('enraged', () => furies++);
    battle.plant('tiro', { row: 1, col: 0 });
    run(battle, 49);
    expect(stages).toEqual([1, 2, 3]);
    expect(furies).toBe(1);
  });

  it('tiros das duas fileiras o acertam, e os que perfuram valem o dobro', () => {
    const lostTo = (id: string, row: number) => {
      const { battle, zombie } = start(calm);
      battle.plant(id, { row, col: 0 });
      run(battle, 10);
      return 1000 - zombie.health;
    };
    expect(lostTo('tiro', 1)).toBeGreaterThan(0);
    expect(lostTo('tiro', 2)).toBe(lostTo('tiro', 1));
    expect(lostTo('tiro', 0)).toBe(0);
    expect(lostTo('espinho', 1)).toBe(2 * lostTo('tiro', 1));
  });

  it('cada cortador tira vida uma vez e não o derruba', () => {
    const { battle, zombie } = start(calm, { x: -0.5 });
    run(battle, 1.2);
    expect(zombie.health).toBe(400);
    expect(battle.status).toBe('playing');
    zombie.health = 10;
    expect(battle.mowers.filter(({ running }) => running)).toHaveLength(2);
  });

  it('o gelo o atrasa, mas não o congela, e a boca só o morde', () => {
    const { battle, zombie } = start(calm, { x: 5.7 });
    battle.plant('gelo', { row: 1, col: 5 });
    run(battle, 1);
    expect(zombie.frozen).toBe(0);
    expect(zombie.chilled).toBeGreaterThan(0);
    battle.plant('boca', { row: 1, col: 4 });
    zombie.x = 4.8;
    run(battle, 1.7);
    expect(zombie.health).toBe(940);
  });
});

describe('tiro gelado', () => {
  it('atrasa quem leva, e o quarto sai carregado e congela', () => {
    const { battle, zombie } = start(walker);
    const charged: unknown[] = [];
    battle.events.on('attack', (event) => charged.push(!!event.charged));
    battle.plant('frio', { row: 1, col: 5 });
    run(battle, 2);
    expect(zombie.chilled).toBeGreaterThan(3);
    expect(zombie.frozen).toBe(0);
    run(battle, 3.1);
    expect(charged.slice(0, 4)).toEqual([false, false, false, true]);
    expect(zombie.frozen).toBeGreaterThan(5);
    expect(zombie.chilled).toBe(10);
  });

  it('a porta segura o frio', () => {
    const { battle, zombie } = start({ ...walker, shield: true });
    battle.plant('frio', { row: 1, col: 5 });
    run(battle, 6);
    expect(zombie.chilled + zombie.frozen).toBe(0);
  });
});
