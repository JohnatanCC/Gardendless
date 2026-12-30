import { beforeEach, describe, expect, it } from 'vitest';
import { createRandom } from '@/core/random';
import { Battle, SUN_LIFE } from './Battle';
import type { BattleLevel, BattlePlantRules, PlantAttack, PlantStats, ZombieStats } from './types';

const map = { grid: { cols: 9, rows: 1, tile: 1.3 }, water: [] };
const zombie: ZombieStats = {
  id: 'zumbi',
  name: 'Zumbi',
  health: 100,
  speed: 0.25,
  bite: { damage: 50, every: 0.5 },
};
const plant = (id: string, battle: Partial<PlantStats>): BattlePlantRules => ({
  id,
  name: id,
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  battle: { cost: 50, recharge: 5, health: 200, ...battle },
});
const shot: PlantAttack = { kind: 'shot', damage: 50, every: 2, windup: 1, speed: 6 };
const lob: PlantAttack = { kind: 'lob', damage: 100, every: 3, windup: 0.6 };
const swallow: PlantAttack = { kind: 'swallow', reach: 1.15, windup: 0.5, digest: 40, rest: 2 };
const plants = [
  plant('sol', { sun: { amount: 50, every: 6 } }),
  plant('tiro', { attack: shot }),
  plant('arco', { attack: lob }),
  plant('boca', { attack: swallow }),
];

let log: string[];
function start(changes: Partial<BattleLevel> = {}) {
  const battle = new Battle({
    level: {
      id: 'teste',
      name: 'Teste',
      scenarioId: '',
      cards: plants.map(({ id }) => id),
      startingSun: 1000,
      skySun: { amount: 25, every: 1000 },
      waves: [{ at: 1, zombies: ['zumbi'] }],
      ...changes,
    },
    map,
    findPlant: (id) => plants.find((item) => item.id === id)!,
    findZombie: () => zombie,
    random: createRandom(1),
  });
  for (const name of ['caught', 'digested', 'zombieDied', 'plantEaten', 'hugeWave'] as const) {
    battle.events.on(name, () => log.push(name));
  }
  return battle;
}
function run(battle: Battle, seconds: number, dt = 1 / 60) {
  for (let left = seconds; left > 1e-9; left -= dt) battle.update(Math.min(dt, left));
}
const at = (col: number) => ({ col, row: 0 });

describe('batalha', () => {
  beforeEach(() => {
    log = [];
  });

  it('plantar gasta sol e começa a recarga', () => {
    const battle = start({ startingSun: 100 });
    expect(battle.plant('sol', at(0))).toBe('ok');
    expect(battle.sun).toBe(50);
    expect(battle.plant('sol', at(1))).toBe('recharging');
    expect(battle.plant('tiro', at(0))).toBe('occupied');
    expect(battle.plant('tiro', at(1))).toBe('ok');
    expect(battle.plant('arco', at(2))).toBe('expensive');
    expect(battle.plant('outra', at(2))).toBe('unavailable');
    run(battle, 5.1);
    expect(battle.rechargeLeft('sol')).toBe(0);
  });

  it('dá 50 de sol a cada 6 segundos, e o sol esquecido some', () => {
    const battle = start({ startingSun: 50, waves: [{ at: 100, zombies: ['zumbi'] }] });
    battle.plant('sol', at(0));
    run(battle, 5.9);
    expect(battle.drops).toHaveLength(0);
    run(battle, 0.2);
    expect(battle.drops).toHaveLength(1);
    battle.collect(battle.drops[0].id);
    expect(battle.sun).toBe(50);
    expect(battle.drops).toHaveLength(0);
    run(battle, 6);
    const [forgotten] = battle.drops;
    run(battle, SUN_LIFE);
    expect(battle.drops).not.toContain(forgotten);
  });

  it.each(['tiro', 'arco'])('"%s" derruba o zumbi e vence a fase', (id) => {
    const battle = start();
    battle.plant(id, at(0));
    run(battle, 20);
    expect(log).toEqual(['zombieDied']);
    expect(battle.status).toBe('won');
  });

  it('o resultado não depende da velocidade da máquina', () => {
    for (const dt of [1 / 144, 1 / 20]) {
      const battle = start();
      battle.plant('tiro', at(0));
      run(battle, 20, dt);
      expect(battle.status).toBe('won');
    }
  });

  it('a boca engole um zumbi e fica sem defesa enquanto mastiga', () => {
    const battle = start({
      waves: [
        { at: 1, zombies: ['zumbi'] },
        { at: 6, zombies: ['zumbi'] },
      ],
    });
    battle.plant('boca', at(5));
    run(battle, 30);
    expect(log).toEqual(['caught', 'plantEaten']);
  });

  it('a boca volta a caçar depois de digerir', () => {
    const battle = start({
      waves: [
        { at: 1, zombies: ['zumbi'] },
        { at: 50, zombies: ['zumbi'] },
      ],
    });
    battle.plant('boca', at(5));
    run(battle, 75);
    expect(log).toEqual(['caught', 'digested', 'caught']);
    expect(battle.status).toBe('won');
  });

  it('o zumbi come a planta, segue andando e chega à casa', () => {
    const battle = start();
    battle.plant('sol', at(4));
    run(battle, 21);
    expect(battle.zombies[0].eating).toBeTruthy();
    run(battle, 40);
    expect(log).toEqual(['plantEaten']);
    expect(battle.status).toBe('lost');
    expect(battle.plant('tiro', at(0))).toBe('unavailable');
  });

  it('ninguém atira antes de o zumbi entrar no gramado', () => {
    const battle = start();
    let attacks = 0;
    battle.events.on('attack', () => attacks++);
    battle.plant('tiro', at(0));
    run(battle, 2);
    expect(battle.zombies).toHaveLength(1);
    expect(attacks).toBe(0);
  });
});
