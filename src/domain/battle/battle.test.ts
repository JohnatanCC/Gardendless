import { beforeEach, describe, expect, it } from 'vitest';
import { createRandom } from '@/core/random';
import { Battle, speedOf, SUN_LIFE } from './Battle';
import type { GardenMap } from '../types';
import type {
  BattleLevel,
  BattlePlantRules,
  PlantAttack,
  PlantStats,
  ZombieInBattle,
  ZombieStats,
} from './types';

const map = { grid: { cols: 9, rows: 1, tile: 1.3 }, water: [] };
const zombie: ZombieStats = {
  id: 'zumbi',
  name: 'Zumbi',
  health: 100,
  speed: 0.25,
  bite: { damage: 50, every: 0.5 },
};
const giant: ZombieStats = {
  id: 'gigante',
  name: 'Gigante',
  health: 1000,
  speed: 0.25,
  tooBig: true,
  smash: { reach: 0.75, windup: 1, rest: 1 },
};
const carrier: ZombieStats = {
  ...giant,
  id: 'carregador',
  rider: { zombie: 'zumbi', below: 0.5, ahead: 4, windup: 1, flight: 1 },
};
const floating: ZombieStats = {
  ...zombie,
  id: 'balao',
  name: 'Balão',
  balloon: { speed: 0.5, health: 50 },
};
const plant = (id: string, battle: Partial<PlantStats>): BattlePlantRules => ({
  id,
  name: id,
  traits: [],
  habitat: { favorite: 'land', lives: ['land'] },
  battle: { cost: 50, recharge: 5, health: 200, ...battle },
});
const shot = { kind: 'shot', damage: 50, every: 2, windup: 1, speed: 6 } as const;
const double: PlantAttack = { ...shot, volley: { shots: 2, gap: 0.3 } };
const thorn: PlantAttack = { ...shot, damage: 20, pierce: { targets: 3, loss: 1 } };
/** Atravessa todos e deixa a fileira em chamas. */
const tornado: PlantAttack = {
  ...shot,
  damage: 30,
  every: 6,
  speed: 5,
  pierce: { targets: Infinity, loss: 0 },
  tall: true,
  trail: { damage: 20, time: 3 },
};
const burrow = { reach: 0.75, damage: 15, every: 1, calm: 0.5 };
const lob: PlantAttack = { kind: 'lob', damage: 100, every: 3, windup: 0.6 };
const swallow: PlantAttack = {
  kind: 'swallow',
  reach: 1.15,
  windup: 0.5,
  digest: 40,
  rest: 2,
  bite: 60,
};
const mine: PlantAttack = { kind: 'mine', arming: 10, windup: 0.3, reach: 0.75, damage: 1000 };
const ice: PlantAttack = {
  kind: 'freeze',
  windup: 0.3,
  reach: 0.75,
  hold: 6,
  chill: { pace: 0.5, time: 10 },
};
const ghost: PlantAttack = {
  kind: 'drain',
  reach: 2.5,
  damage: 10,
  every: 0.5,
  capacity: 100,
  patience: 4,
  fuse: 2,
  windup: 0.3,
  blast: { damage: 400, reach: 1.5 },
};
const plants = [
  plant('sol', { sun: { amount: 50, every: 6 } }),
  plant('flor', { sun: { amount: 25, every: 6, windup: 0.6 } }),
  plant('tiro', { attack: shot }),
  plant('dupla', { attack: double }),
  plant('espinho', { attack: thorn }),
  plant('chama', { attack: tornado }),
  plant('cacto', { attack: thorn, burrow }),
  plant('alto', { attack: { ...thorn, sky: true }, burrow }),
  plant('arco', { attack: lob }),
  plant('boca', { attack: swallow }),
  plant('mina', { attack: mine }),
  plant('gelo', { attack: ice }),
  plant('fantasma', { attack: ghost }),
  plant('muro', { health: 500 }),
];

let log: string[];
/** Zumbis que só um grupo de testes usa. */
let extra: ZombieStats[] = [];
function start(changes: Partial<BattleLevel> = {}, garden: GardenMap = map) {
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
    map: garden,
    findPlant: (id) => plants.find((item) => item.id === id)!,
    findZombie: (id) =>
      [giant, carrier, floating, ...extra].find((item) => item.id === id) ?? zombie,
    random: createRandom(1),
  });
  for (const name of [
    'caught',
    'digested',
    'armed',
    'exploded',
    'zombieDied',
    'plantEaten',
    'hugeWave',
    'mowerStarted',
  ] as const) {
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

  it('avisa um instante antes de soltar o sol, uma vez por sol', () => {
    const battle = start({ waves: [{ at: 100, zombies: ['zumbi'] }] });
    const times: number[] = [];
    battle.events.on('sunComing', () => times.push(battle.time));
    battle.plant('flor', at(0));
    battle.plant('sol', at(1)); // sem preparo, não avisa
    run(battle, 5.3);
    expect(times).toEqual([]);
    run(battle, 7);
    expect(times).toEqual([expect.closeTo(5.4, 1), expect.closeTo(11.4, 1)]);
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

  it('a dupla atira duas vezes por ataque, uma logo depois da outra', () => {
    const battle = start({ waves: [{ at: 0, zombies: ['zumbi'] }] });
    const hits: number[] = [];
    battle.events.on('shotLanded', () => hits.push(battle.time));
    battle.plant('dupla', at(5));
    run(battle, 20);
    expect(hits).toHaveLength(2);
    // o zumbi andou um pouco na direção da planta, então o segundo chega um tiquinho antes
    expect(hits[1] - hits[0]).toBeGreaterThan(0.2);
    expect(hits[1] - hits[0]).toBeLessThanOrEqual(0.31);
    expect(log).toEqual(['zombieDied']);
  });

  it('o segundo tiro não sai se a planta for comida antes', () => {
    const battle = start({ waves: [{ at: 0, zombies: ['zumbi'] }] });
    let hits = 0;
    let attackedAt = Infinity;
    battle.events.on('shotLanded', () => hits++);
    battle.plant('dupla', at(5));
    battle.events.on('attack', () => (attackedAt = battle.time));
    while (!hits && battle.time < 20) {
      battle.update(1 / 60);
      // some logo depois de o primeiro tiro partir
      if (battle.time > attackedAt + shot.windup + 0.05) battle.plants = [];
    }
    run(battle, 1);
    expect(hits).toBe(1);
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

  it('a mina arma depois de um tempo, explode com quem chega perto e some', () => {
    const battle = start();
    battle.plant('mina', at(5));
    run(battle, 9.9);
    expect(log).toEqual([]);
    run(battle, 0.2);
    expect(log).toEqual(['armed']);
    run(battle, 12);
    expect(log).toEqual(['armed', 'exploded', 'zombieDied']);
    expect(battle.plants).toEqual([]);
    expect(battle.status).toBe('won');
  });

  it('a mina espera o zumbi chegar', () => {
    const battle = start({ waves: [{ at: 60, zombies: ['zumbi'] }] });
    battle.plant('mina', at(5));
    run(battle, 60);
    expect(log).toEqual(['armed']);
    expect(battle.plants).toHaveLength(1);
  });

  it('a mina que ainda não armou é comida como qualquer planta', () => {
    const battle = start();
    run(battle, 12); // o zumbi já está perto da coluna 6
    battle.plant('mina', at(6));
    run(battle, 5);
    expect(log).toEqual(['plantEaten']);
  });

  it('a explosão pega todos os zumbis do quadrado, e só eles', () => {
    const battle = start();
    battle.plant('mina', at(5));
    run(battle, 10.1);
    const [first] = battle.zombies;
    const near = { ...first, id: 'perto', x: 6.2 };
    const far = { ...first, id: 'longe', x: 8.5 };
    first.x = 5.8;
    battle.zombies.push(near, far);
    run(battle, 1);
    expect(log).toEqual(['armed', 'exploded', 'zombieDied', 'zombieDied']);
    expect(battle.zombies).toEqual([far]);
  });

  it('a explosão não alcança a fileira vizinha', () => {
    const battle = start({}, { ...map, grid: { ...map.grid, rows: 2 } });
    battle.plant('mina', at(5));
    run(battle, 10.1);
    const [first] = battle.zombies;
    Object.assign(first, { row: 0, x: 5.7 });
    battle.zombies.push({ ...first, id: 'vizinho', row: 1 });
    run(battle, 0.5);
    expect(battle.zombies.map(({ id }) => id)).toEqual(['vizinho']);
  });

  it('o zumbi come a planta, segue andando e chega à casa sem cortador', () => {
    const battle = start();
    battle.mowers = [];
    battle.plant('sol', at(4));
    run(battle, 21);
    expect(battle.zombies[0].eating).toBeTruthy();
    run(battle, 40);
    expect(log).toEqual(['plantEaten']);
    expect(battle.status).toBe('lost');
    expect(battle.plant('tiro', at(0))).toBe('unavailable');
  });

  it('a mordida avisa quanto da planta sobrou', () => {
    const battle = start();
    const left: number[] = [];
    battle.events.on('bitten', (bite) => left.push(bite.left));
    battle.plant('muro', at(6));
    run(battle, 40);
    expect(left).toEqual([0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0]);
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

describe('gigante', () => {
  const giantWave = { waves: [{ at: 1, zombies: ['gigante'] }] };
  /** Corre até ele ficar a `x` do começo do gramado. */
  const walkTo = (battle: Battle, x: number) => {
    run(battle, 1.1);
    battle.zombies[0].x = x;
  };

  it('ergue o tronco antes de bater, e um golpe só derruba qualquer planta', () => {
    const battle = start(giantWave);
    battle.plant('muro', { col: 3, row: 0 });
    walkTo(battle, 3.7);
    run(battle, 0.9);
    expect(battle.plants).toHaveLength(1);
    run(battle, 0.2);
    expect(battle.plants).toHaveLength(0);
    expect(log).toContain('plantEaten');
  });

  it('descansa depois do golpe e só então volta a andar', () => {
    const battle = start(giantWave);
    battle.plant('muro', { col: 3, row: 0 });
    walkTo(battle, 3.7);
    run(battle, 1.1);
    const { x } = battle.zombies[0];
    run(battle, 0.8);
    expect(battle.zombies[0].x).toBe(x);
    run(battle, 0.5);
    expect(battle.zombies[0].x).toBeLessThan(x);
  });

  it('se a planta some no meio do golpe, ele bate no chão', () => {
    const battle = start(giantWave);
    const hits: (string | null)[] = [];
    battle.events.on('smashed', ({ plantId }) => hits.push(plantId));
    battle.plant('muro', { col: 3, row: 0 });
    walkTo(battle, 3.7);
    run(battle, 0.5);
    battle.plants = [];
    run(battle, 0.7);
    expect(hits).toEqual([null]);
  });

  it('não cabe na boca da Carnívora: leva só uma mordida', () => {
    const battle = start(giantWave);
    battle.plant('boca', { col: 2, row: 0 });
    run(battle, 1.3);
    battle.zombies[0].x = 3.1;
    run(battle, 0.6);
    expect(battle.zombies[0].health).toBe(940);
    expect(log).not.toContain('caught');
  });

  it('a mina explode antes de ser esmagada', () => {
    const battle = start(giantWave);
    battle.plant('mina', { col: 3, row: 0 });
    run(battle, 10.5);
    battle.zombies[0].x = 3.8;
    run(battle, 1.2);
    expect(log).toContain('exploded');
    expect(battle.zombies).toHaveLength(0);
  });

  it('o cortador também derruba o gigante', () => {
    const battle = start(giantWave);
    walkTo(battle, -0.5);
    run(battle, 1);
    expect(battle.zombies).toHaveLength(0);
  });
});

describe('gigante com um zumbinho nas costas', () => {
  const waves = [{ at: 1, zombies: ['carregador'] }];
  /** Ele a `x` do começo do gramado, com `health` de vida. */
  const meet = (x: number, health: number) => {
    const battle = start({ waves });
    run(battle, 1.1);
    Object.assign(battle.zombies[0], { x, health });
    return battle;
  };
  const rider = (battle: Battle) => battle.zombies.find(({ stats }) => stats.id === 'zumbi');

  it('não solta o zumbinho enquanto tiver mais da metade da vida', () => {
    const battle = meet(8, 501);
    run(battle, 5);
    expect(battle.zombies).toHaveLength(1);
    expect(battle.zombies[0].hasRider).toBe(true);
  });

  it('com metade da vida, para, prepara e lança o zumbinho quatro quadrados à frente', () => {
    const battle = meet(8, 500);
    run(battle, 0.9);
    expect(battle.zombies).toHaveLength(1);
    expect(battle.zombies[0].x).toBe(8);
    run(battle, 0.2);
    expect(battle.zombies[0].hasRider).toBe(false);
    expect(rider(battle)).toMatchObject({ row: 0, health: 100, jump: { from: 8, to: 4 } });
    run(battle, 1);
    expect(rider(battle)).toMatchObject({ x: 4, jump: null });
  });

  it('depois de cair, o zumbinho levanta e anda como qualquer outro', () => {
    const battle = meet(8, 500);
    run(battle, 4);
    expect(rider(battle)!.x).toBeLessThan(4);
    battle.plant('muro', { col: 2, row: 0 });
    run(battle, 8);
    expect(rider(battle)!.eating).not.toBeNull();
  });

  it('lança uma vez só e volta a andar', () => {
    const battle = meet(8, 500);
    run(battle, 1.5);
    const { x } = battle.zombies[0];
    run(battle, 6);
    expect(battle.zombies).toHaveLength(2);
    expect(battle.zombies[0].x).toBeLessThan(x);
  });

  it('perto da casa, o zumbinho cai ainda dentro do gramado', () => {
    const battle = meet(2, 500);
    run(battle, 2.1);
    expect(rider(battle)!.x).toBe(0);
    expect(battle.status).toBe('playing');
  });

  it('termina o golpe que já começou antes de lançar', () => {
    const battle = meet(3.7, 1000);
    battle.plant('muro', { col: 3, row: 0 });
    run(battle, 0.5);
    battle.zombies[0].health = 400;
    run(battle, 0.6);
    expect(log).toContain('plantEaten');
    expect(battle.zombies).toHaveLength(1);
    run(battle, 2.1);
    expect(battle.zombies).toHaveLength(2);
  });

  it('no ar, o tiro passa por baixo do zumbinho', () => {
    const battle = meet(8, 500);
    run(battle, 1.05);
    battle.plant('tiro', { col: 3, row: 0 });
    const hit: string[] = [];
    battle.events.on('shotLanded', ({ zombieId }) => hit.push(zombieId));
    run(battle, 0.9);
    expect(rider(battle)!.jump).not.toBeNull();
    expect(hit).not.toContain(rider(battle)!.id);
  });

  it('se cai antes de lançar, o zumbinho vai junto', () => {
    const battle = meet(8, 500);
    run(battle, 0.5);
    battle.zombies[0].x = -0.6;
    run(battle, 0.3);
    expect(log).toContain('mowerStarted');
    expect(battle.zombies).toHaveLength(0);
    expect(battle.status).toBe('won');
  });
});

describe('zumbi do balão', () => {
  const waves = [{ at: 1, zombies: ['balao'] }];
  const flight = (...cards: [string, number][]) => {
    const battle = start({ waves });
    cards.forEach(([id, col]) => battle.plant(id, { col, row: 0 }));
    run(battle, 1.1);
    return battle;
  };

  it('voa mais rápido, por cima das plantas, sem parar para comer', () => {
    const battle = flight(['muro', 6]);
    const [target] = battle.zombies;
    target.x = 7;
    run(battle, 4);
    expect(target.x).toBeCloseTo(5, 1);
    expect(battle.plants[0].health).toBe(500);
  });

  it('tiro comum, boca e mina não o alcançam', () => {
    const battle = flight(['tiro', 0], ['boca', 4], ['mina', 3]);
    const [target] = battle.zombies;
    const attacks: string[] = [];
    battle.events.on('attack', ({ plantId }) => attacks.push(plantId));
    run(battle, 15);
    expect(attacks).toEqual([]);
    expect(target).toMatchObject({ health: 100, flying: true });
  });

  it('o cortador não o alcança, e ele chega à casa', () => {
    const battle = flight();
    run(battle, 25);
    expect(battle.status).toBe('lost');
    expect(battle.mowers[0].running).toBe(false);
  });

  /** O que acontece com o balão, na ordem, até ele estourar. */
  const untilItPops = (battle: Battle) => {
    const seen: string[] = [];
    battle.events.on('balloonHurt', () => seen.push('aguentou'));
    battle.events.on('popped', () => seen.push('estourou'));
    while (battle.zombies[0].flying && battle.time < 20) battle.update(1 / 60);
    return seen;
  };

  it('o balão tem 50 de vida: aguenta dois espinhos de 20 e estoura no terceiro', () => {
    const battle = flight(['alto', 0]);
    const [target] = battle.zombies;
    expect(untilItPops(battle)).toEqual(['aguentou', 'aguentou', 'estourou']);
    expect(target.health).toBe(100);
  });

  it('o arremesso o alcança, e a força que sobra não fere o zumbi', () => {
    const battle = flight(['arco', 0]);
    const [target] = battle.zombies;
    expect(untilItPops(battle)).toEqual(['estourou']);
    expect(target).toMatchObject({ health: 100, flying: false });
  });

  it('o arremesso mira no mais adiantado, voando ou a pé, e avisa se é no alto', () => {
    const battle = flight(['arco', 0]);
    const [target] = battle.zombies;
    const { id } = battle.plants[0];
    target.x = 6;
    battle.zombies.push({ ...target, id: 'a-pe', stats: zombie, flying: false, x: 4 });
    expect(battle.aim(id)).toMatchObject({ high: false });
    target.x = 3;
    expect(battle.aim(id)).toMatchObject({ high: true });
  });

  it('os golpes do alto estouram o balão sem ferir; ele cai, espera e segue a pé', () => {
    const battle = flight(['alto', 0]);
    const [target] = battle.zombies;
    let fell = 0;
    battle.events.on('popped', () => fell++);
    while (target.flying && battle.time < 20) battle.update(1 / 60);
    expect(fell).toBe(1);
    expect(target.health).toBe(100);
    const { x } = target;
    run(battle, 0.3);
    expect(target.x).toBe(x);
    run(battle, 1.5);
    expect(target.x).toBeLessThan(x);
    run(battle, 12);
    expect(log).toContain('zombieDied');
  });

  it('o cacto avisa quando se estica e quando volta', () => {
    const battle = flight(['alto', 0]);
    const aims: boolean[] = [];
    battle.events.on('aimed', ({ high }) => aims.push(high));
    run(battle, 12);
    expect(aims).toEqual([true, false]);
  });

  it('o tiro alto não acerta quem anda, e o baixo não acerta quem voa', () => {
    const battle = flight(['alto', 0]);
    const [target] = battle.zombies;
    target.x = 8;
    const walker = { ...target, id: 'a-pe', stats: zombie, flying: false, x: 4 };
    battle.zombies.push(walker);
    while (target.flying && battle.time < 20) battle.update(1 / 60);
    expect(walker.health).toBe(100);
  });

  it('quem voa por cima não faz o cacto se enterrar', () => {
    const battle = flight(['alto', 3]);
    battle.zombies[0].x = 3;
    run(battle, 0.3);
    expect(battle.plants[0].burrowed).toBe(false);
  });
});

describe('cortador de grama', () => {
  beforeEach(() => {
    log = [];
  });

  /** Segundos que o zumbi leva da entrada até o cortador. */
  const CROSSING = 41;
  const rows = (count: number) => ({ ...map, grid: { ...map.grid, rows: count } });

  it('cada fileira começa com um, parado', () => {
    const battle = start({}, rows(3));
    expect(battle.mowers.map(({ row, running }) => [row, running])).toEqual([
      [0, false],
      [1, false],
      [2, false],
    ]);
  });

  it('espera o zumbi sair do gramado para ligar', () => {
    const battle = start();
    run(battle, 1 + CROSSING - 4);
    expect(battle.zombies).toHaveLength(1);
    expect(battle.mowers[0].running).toBe(false);
  });

  it('salva a casa do zumbi que passou, por mais forte que ele seja', () => {
    zombie.health = 1e6;
    const battle = start();
    run(battle, 1 + CROSSING);
    zombie.health = 100;
    expect(log).toEqual(['mowerStarted', 'zombieDied']);
    expect(battle.status).toBe('won');
  });

  it('atravessa a fileira, leva todos os zumbis dela e vai embora', () => {
    const battle = start({
      waves: [
        { at: 1, zombies: ['zumbi'] },
        { at: 25, zombies: ['zumbi'] },
        { at: 35, zombies: ['zumbi'] },
        { at: 200, zombies: ['zumbi'] },
      ],
    });
    run(battle, 1 + CROSSING + 5);
    expect(log).toEqual(['mowerStarted', 'zombieDied', 'zombieDied', 'zombieDied']);
    expect(battle.mowers).toEqual([]);
  });

  it('não mexe nas plantas nem nas outras fileiras', () => {
    const battle = start(
      {
        waves: [
          { at: 1, zombies: ['zumbi'] },
          { at: 20, zombies: ['zumbi'] },
          { at: 200, zombies: ['zumbi'] },
        ],
      },
      rows(2),
    );
    run(battle, 1.1);
    const { row } = battle.zombies[0];
    // atrás do zumbi, para ele não parar para comer
    run(battle, 20);
    battle.plant('sol', { col: 8, row });
    run(battle, CROSSING - 15);
    expect(battle.zombies.map((other) => other.row)).toEqual([1 - row]);
    expect(battle.plants).toHaveLength(1);
    expect(battle.mowers.map((mower) => mower.row)).toEqual([1 - row]);
  });

  it('só salva uma vez: o próximo zumbi da fileira chega à casa', () => {
    const battle = start({
      waves: [
        { at: 1, zombies: ['zumbi'] },
        { at: 60, zombies: ['zumbi'] },
      ],
    });
    run(battle, 120);
    expect(log).toEqual(['mowerStarted', 'zombieDied']);
    expect(battle.status).toBe('lost');
  });

  it('funciona igual em uma máquina lenta', () => {
    const battle = start();
    run(battle, 1 + CROSSING + 5, 1);
    expect(battle.status).toBe('won');
  });

  /** Põe quatro zumbis na fileira, nestes lugares. */
  const withZombies = (spots: number[]) => {
    const battle = start({ waves: [{ at: 0, zombies: spots.map(() => 'zumbi') }] });
    battle.update(0.001);
    battle.zombies.forEach((item, i) => (item.x = spots[i]));
    return battle;
  };
  const lost = (battle: Battle) => battle.zombies.map(({ health }) => zombie.health - health);

  it('o espinho atravessa até 3 zumbis e perde 1 de dano a cada um', () => {
    const battle = withZombies([5, 6, 7, 8]);
    battle.plant('espinho', at(0));
    const landed: boolean[] = [];
    battle.events.on('shotLanded', ({ stops }) => landed.push(stops));
    while (landed.length < 3 && battle.time < 5) battle.update(1 / 60);
    run(battle, 0.3);
    expect(lost(battle)).toEqual([20, 19, 18, 0]);
    expect(landed).toEqual([false, false, true]);
  });

  it('um quadro lento não faz o espinho pular nem repetir zumbis', () => {
    const battle = withZombies([5, 5.1, 5.2, 8]);
    battle.plant('espinho', at(0));
    for (let i = 0; i < 12; i++) battle.update(0.25);
    expect(lost(battle).slice(0, 3)).toEqual([20, 19, 18]);
  });

  it('o cacto se enterra quando um zumbi chega, e ninguém consegue mordê-lo', () => {
    const battle = withZombies([5.2]);
    const cues: string[] = [];
    battle.events.on('burrowed', () => cues.push('entrou'));
    battle.events.on('surfaced', () => cues.push('saiu'));
    battle.plant('cacto', at(3));
    battle.zombies[0].health = 1000;
    run(battle, 18);
    expect(log).not.toContain('plantEaten');
    expect(battle.plants[0].health).toBe(200);
    expect(battle.zombies[0].x).toBeLessThan(2);
    expect(cues).toEqual(['entrou', 'saiu']);
  });

  it('enterrado, fere todos os que estão em cima, 15 por segundo, e não atira', () => {
    const battle = withZombies([3, 3.3, 6]);
    battle.plant('cacto', at(3));
    battle.plants[0].age = 5;
    battle.zombies.forEach((item) => Object.assign(item, { stats: { ...zombie, speed: 0 } }));
    run(battle, 3.05);
    expect(lost(battle)).toEqual([45, 45, 0]);
    expect(battle.plants[0].burrowed).toBe(true);
  });

  it('enterrar interrompe o tiro que estava sendo preparado', () => {
    const battle = withZombies([6]);
    battle.plant('cacto', at(3));
    battle.plants[0].age = 5;
    run(battle, 0.5);
    expect(battle.plants[0].windup).not.toBeNull();
    battle.zombies[0].x = 3.2;
    run(battle, 0.1);
    expect(battle.plants[0].windup).toBeNull();
  });
});

describe('zumbi saltador', () => {
  const vault = { speed: 0.5, reach: 0.75, time: 1 };
  const jumper: ZombieStats = { ...zombie, id: 'saltador', name: 'Saltador', vault };
  const race = (...cards: [string, number][]) => {
    extra = [jumper];
    const battle = start({ waves: [{ at: 1, zombies: ['saltador'] }] });
    cards.forEach(([id, col]) => battle.plant(id, { col, row: 0 }));
    run(battle, 1.1);
    return battle;
  };

  it('corre com a vara e salta a primeira planta, sem mordê-la', () => {
    const battle = race(['muro', 4]);
    const [target] = battle.zombies;
    target.x = 6.75;
    run(battle, 3.9);
    expect(target.x).toBeCloseTo(4.8, 1);
    run(battle, 1.2);
    expect(target.x).toBeLessThan(3.6);
    expect(target).toMatchObject({ hasPole: false, jump: null });
    expect(battle.plants[0].health).toBe(500);
  });

  it('avisa o salto uma vez, larga a vara e come a planta seguinte', () => {
    const battle = race(['muro', 5], ['sol', 2]);
    let jumps = 0;
    battle.events.on('vaulting', () => jumps++);
    battle.zombies[0].x = 5.8;
    run(battle, 14);
    expect(jumps).toBe(1);
    expect(log).toEqual(['plantEaten']);
    expect(battle.plants.map(({ speciesId }) => speciesId)).toEqual(['muro']);
  });

  it('depois do salto anda na velocidade comum', () => {
    const battle = race(['muro', 5]);
    const [target] = battle.zombies;
    target.x = 5.7;
    run(battle, 2);
    const { x } = target;
    run(battle, 2);
    expect(x - target.x).toBeCloseTo(0.5, 2);
  });

  it('no meio do salto os tiros não o acertam, mas a explosão sim', () => {
    const battle = race(['tiro', 0], ['muro', 5]);
    const [target] = battle.zombies;
    target.x = 5.7;
    run(battle, 0.1);
    expect(target.jump).not.toBeNull();
    let hits = 0;
    battle.events.on('shotLanded', () => hits++);
    run(battle, 0.8);
    expect(hits).toBe(0);

    const mined = race(['mina', 5]);
    mined.zombies[0].x = 8;
    mined.zombies[0].health = 100;
    mined.plants[0].age = 11;
    run(mined, 8);
    expect(log).toContain('exploded');
    expect(log).toContain('zombieDied');
  });
});

describe('escolha das cartas', () => {
  it('a fase espera a escolha, e só as escolhidas podem ser plantadas', () => {
    const battle = start({ slots: 2 });
    expect(battle.status).toBe('choosing');
    run(battle, 5);
    expect(battle.time).toBe(0);
    expect(battle.plant('sol', at(0))).toBe('unavailable');
    battle.begin(['sol', 'tiro']);
    expect(battle.status).toBe('playing');
    expect(battle.cards).toEqual(['sol', 'tiro']);
    expect(battle.plant('muro', at(0))).toBe('unavailable');
    expect(battle.plant('sol', at(0))).toBe('ok');
  });

  it('recusa carta demais, repetida, desconhecida ou nenhuma', () => {
    const battle = start({ slots: 2 });
    for (const cards of [['sol', 'tiro', 'muro'], ['sol', 'sol'], ['outra'], []]) {
      battle.begin(cards);
      expect(battle.status).toBe('choosing');
    }
  });
});

describe('esteira', () => {
  const conveyor = { every: 2, capacity: 3, cards: ['tiro', 'muro'] };
  const roll = () => start({ conveyor, startingSun: 0, waves: [{ at: 60, zombies: ['zumbi'] }] });

  it('entrega uma planta por vez, até encher', () => {
    const battle = roll();
    run(battle, 0.1);
    expect(battle.belt).toHaveLength(1);
    run(battle, 2);
    expect(battle.belt).toHaveLength(2);
    run(battle, 20);
    expect(battle.belt).toHaveLength(3);
    battle.belt.forEach(({ speciesId }) => expect(conveyor.cards).toContain(speciesId));
  });

  it('plantar é de graça, gasta a carta e só vale para o que está nela', () => {
    const battle = roll();
    run(battle, 0.1);
    const [{ speciesId }] = battle.belt;
    const other = conveyor.cards.find((id) => id !== speciesId)!;
    expect(battle.plant(other, at(1))).toBe('unavailable');
    expect(battle.plant(speciesId, at(1))).toBe('ok');
    expect(battle.sun).toBe(0);
    expect(battle.belt).toHaveLength(0);
    expect(battle.plant(speciesId, at(2))).toBe('unavailable');
  });

  it('não cai sol do céu', () => {
    const battle = start({ conveyor, skySun: { amount: 25, every: 1 } });
    run(battle, 10);
    expect(battle.drops).toHaveLength(0);
  });
});

describe('zumbi-bandeira', () => {
  const rally = { reach: 1.5, speed: 1.15, damage: 1.25, health: 1.2 };
  const bearer: ZombieStats = { ...zombie, id: 'bandeira', name: 'Bandeira', rally };
  const garden = { ...map, grid: { ...map.grid, rows: 4 } };
  /** O da bandeira na fileira 1, x = 6, e um zumbi onde o teste pedir. */
  const meet = (row: number, x: number, kind = 'zumbi') => {
    extra = [bearer];
    const battle = start({ waves: [{ at: 1, zombies: ['bandeira', kind] }] }, garden);
    run(battle, 1);
    const [leader, other] = battle.zombies;
    Object.assign(leader, { row: 1, x: 6 });
    Object.assign(other, { row, x });
    return { battle, leader, other };
  };

  it.each([
    [0, 7.4, true],
    [1, 4.6, true],
    [2, 6, true],
    [3, 6, false],
    [1, 7.8, false],
  ])('na fileira %i, em x = %f, fortalece: %s', (row, x, inside) => {
    const { battle, leader, other } = meet(row, x);
    run(battle, 0.05);
    expect(!!other.boost).toBe(inside);
    expect(leader.boost).toBeNull();
  });

  it('quem está perto anda 15% mais rápido', () => {
    const { battle, leader, other } = meet(2, 6.5);
    run(battle, 2);
    expect(6.5 - other.x).toBeCloseTo((6 - leader.x) * 1.15, 1);
    expect(6.5 - other.x).toBeGreaterThan(6 - leader.x);
  });

  it('a mordida tira mais vida da planta', () => {
    const { battle, other } = meet(2, 6.5);
    battle.plant('muro', { col: 6, row: 2 });
    run(battle, 0.6);
    expect(other.boost).toBe(rally);
    expect(battle.plants[0].health).toBe(500 - 62.5);
  });

  it('ganha vida uma vez só, mesmo saindo e voltando', () => {
    const { battle, leader, other } = meet(2, 6);
    run(battle, 0.05);
    expect(other.health).toBe(120);
    other.x = 9;
    run(battle, 0.05);
    expect(other.boost).toBeNull();
    other.x = leader.x;
    run(battle, 0.05);
    expect(other.health).toBe(120);
  });

  it('sem quem carregue a bandeira, a força acaba e a vida extra fica', () => {
    const { battle, leader, other } = meet(2, 6);
    run(battle, 0.05);
    battle.zombies = battle.zombies.filter((each) => each !== leader);
    run(battle, 0.05);
    expect(other).toMatchObject({ boost: null, health: 120 });
  });

  it('também apressa quem está no balão', () => {
    const { battle, other } = meet(2, 6, 'balao');
    run(battle, 1);
    expect(6 - other.x).toBeCloseTo(0.575, 2);
  });
});

describe('zumbi-porta', () => {
  const shielded: ZombieStats = { ...zombie, id: 'porta', name: 'Porta', shield: true };
  /** Uma planta na coluna 2 e o da porta parado em x, com outro zumbi atrás se o teste pedir. */
  const face = (kind: string, x: number, behind?: string) => {
    extra = [shielded];
    log = [];
    const battle = start({ waves: [{ at: 1, zombies: ['porta', ...(behind ? [behind] : [])] }] });
    battle.events.on('blocked', () => log.push('blocked'));
    battle.plant(kind, at(2));
    run(battle, 1.05);
    const [door, other] = battle.zombies;
    door.x = x;
    if (other) other.x = x + 0.4;
    return { battle, door, other };
  };

  it.each(['tiro', 'dupla'])('a porta segura o golpe de "%s", sem ferir', (kind) => {
    const { battle, door } = face(kind, 6);
    run(battle, 4);
    expect(door.health).toBe(100);
    expect(log).toContain('blocked');
  });

  it('o tiro para na porta e não chega em quem está atrás', () => {
    const { battle, other } = face('tiro', 6, 'zumbi');
    const stops: boolean[] = [];
    battle.events.on('shotLanded', (hit) => stops.push(hit.stops));
    run(battle, 4);
    expect(other.health).toBe(100);
    expect(stops).toContain(true);
  });

  it('o tiro que perfura atravessa a porta e fere os dois', () => {
    const { battle, door, other } = face('espinho', 6, 'zumbi');
    run(battle, 2);
    expect(door.health).toBe(80);
    expect(other.health).toBe(81);
    expect(log).not.toContain('blocked');
  });

  it('o arremesso cai por cima da porta', () => {
    const { battle } = face('arco', 6);
    run(battle, 3);
    expect(log).toContain('zombieDied');
  });

  it('a planta perfurante enterrada também o fere', () => {
    const { battle, door } = face('cacto', 2.5);
    run(battle, 1.5);
    expect(door.health).toBeLessThan(100);
  });

  it('a boca não o engole', () => {
    const { battle } = face('boca', 3);
    run(battle, 2);
    expect(log).not.toContain('caught');
    expect(battle.zombies).toHaveLength(1);
  });

  it('a mina não se gasta com ele, mas outro zumbi a dispara', () => {
    const { battle, door, other } = face('mina', 8, 'zumbi');
    run(battle, 10);
    Object.assign(door, { x: 2.7 });
    Object.assign(other, { x: 6 });
    run(battle, 0.5);
    expect(log).not.toContain('exploded');
    other.x = 2.7;
    run(battle, 0.5);
    expect(log).toContain('exploded');
    expect(battle.zombies).toEqual([door]);
  });

  it('o cortador de grama passa por cima dele', () => {
    const { battle, door } = face('muro', 6);
    door.x = -0.6;
    run(battle, 0.5);
    expect(log).toContain('zombieDied');
  });
});

describe('como cada um caiu', () => {
  const causes = (battle: Battle) => {
    const seen: string[] = [];
    battle.events.on('zombieDied', ({ cause }) => seen.push(cause));
    return seen;
  };

  it('diz se foi um golpe, uma explosão ou o cortador', () => {
    const shooting = start();
    const byShot = causes(shooting);
    shooting.plant('tiro', at(0));
    run(shooting, 30);
    expect(byShot).toEqual(['hit']);

    const mined = start({ waves: [{ at: 12, zombies: ['zumbi'] }] });
    const byMine = causes(mined);
    mined.plant('mina', at(6));
    run(mined, 40);
    expect(byMine).toEqual(['blast']);

    const open = start();
    const byMower = causes(open);
    run(open, 60);
    expect(byMower).toEqual(['mower']);
  });

  it('só a última onda enorme é a final', () => {
    const battle = start({
      waves: [
        { at: 1, zombies: ['zumbi'], huge: true },
        { at: 2, zombies: ['zumbi'] },
        { at: 3, zombies: ['zumbi'], huge: true },
      ],
    });
    const finals: boolean[] = [];
    battle.events.on('hugeWave', ({ last }) => finals.push(last));
    run(battle, 4);
    expect(finals).toEqual([false, true]);
  });
});

describe('pá', () => {
  it('arranca a planta, libera o quadrado e não devolve o sol', () => {
    const battle = start();
    battle.plant('muro', at(3));
    const { sun } = battle;
    const dug: string[] = [];
    battle.events.on('dugUp', ({ plantId }) => dug.push(plantId));

    expect(battle.dig(at(3))).toBe(true);
    expect(battle.plants).toEqual([]);
    expect(dug).toHaveLength(1);
    expect(battle.sun).toBe(sun);
    expect(battle.plant('tiro', at(3))).toBe('ok');
  });

  it('em um quadrado vazio, não faz nada', () => {
    const battle = start();
    battle.plant('muro', at(3));
    expect(battle.dig(at(2))).toBe(false);
    expect(battle.plants).toHaveLength(1);
  });

  it('só funciona com a fase andando', () => {
    const battle = start();
    battle.plant('muro', at(3));
    battle.status = 'lost';
    expect(battle.dig(at(3))).toBe(false);
  });

  it('a mina arrancada não explode mais', () => {
    log = [];
    const battle = start({ waves: [{ at: 20, zombies: ['zumbi'] }] });
    battle.plant('mina', at(8));
    run(battle, 15);
    battle.dig(at(8));
    run(battle, 8);
    expect(log).not.toContain('exploded');
  });
});

describe('planta que absorve vida', () => {
  const garden = { ...map, grid: { ...map.grid, rows: 3 } };
  let drained: { full: number; zombieIds: readonly string[] }[];
  let fading: number[];
  beforeEach(() => {
    log = [];
    extra = [{ ...giant, id: 'parado', speed: 0 }];
    drained = [];
    fading = [];
  });

  /** Quem não anda, a `x` do começo do gramado, e a planta já brotada na coluna 3 da fileira do meio. */
  const meet = (x: number, changes: Partial<ZombieInBattle> = {}) => {
    const battle = start({ waves: [{ at: 1, zombies: ['parado'] }] }, garden);
    battle.events.on('drained', ({ full, zombieIds }) => drained.push({ full, zombieIds }));
    battle.events.on('fading', () => fading.push(battle.time));
    run(battle, 1.1);
    Object.assign(battle.zombies[0], { x, row: 1, ...changes });
    battle.plant('fantasma', { col: 3, row: 1 });
    return battle;
  };
  const clone = (battle: Battle, changes: Partial<ZombieInBattle>) => {
    const other = { ...battle.zombies[0], id: `outro-${battle.zombies.length}`, ...changes };
    battle.zombies.push(other);
    return other;
  };
  const untilBoom = (battle: Battle) => {
    const from = battle.time;
    for (let i = 0; i < 1200 && !log.includes('exploded'); i++) run(battle, 1 / 60);
    return battle.time - from;
  };

  it('alcança os dois quadrados da frente, na fileira dela, e mais ninguém', () => {
    const battle = meet(5.4);
    const [near] = battle.zombies;
    const far = clone(battle, { x: 5.6 });
    const beside = clone(battle, { x: 4, row: 0 });
    const behind = clone(battle, { x: 2.4 });
    run(battle, 2);
    expect(near.health).toBeLessThan(1000);
    for (const { health } of [far, beside, behind]) expect(health).toBe(1000);
  });

  it('sem ninguém ao alcance, espera sem gastar o tempo dela', () => {
    const battle = meet(8);
    run(battle, 30);
    expect(battle.plants).toHaveLength(1);
    expect(drained).toEqual([]);
  });

  it('absorve de todos ao mesmo tempo e enche mais depressa', () => {
    const battle = meet(5);
    clone(battle, { x: 5.2 });
    run(battle, 1.25);
    expect(drained[0]).toEqual({ full: 0.2, zombieIds: [battle.zombies[0].id, 'outro-1'] });
  });

  it('cheia, explode e fere muito quem está em volta, nas três fileiras', () => {
    const battle = meet(4.3);
    const [target] = battle.zombies;
    clone(battle, { x: 4.4 });
    const beside = clone(battle, { x: 3, row: 0 });
    const far = clone(battle, { x: 4.8, row: 2 });
    untilBoom(battle);
    expect(fading).toEqual([]);
    expect(battle.plants).toEqual([]);
    expect(target.health).toBe(1000 - 50 - 400);
    expect(beside.health).toBe(600);
    expect(far.health).toBe(1000);
  });

  it('se não enche a tempo, avisa, faz a contagem e explode com a força do que absorveu', () => {
    const battle = meet(4.3, { health: 30 });
    const beside = clone(battle, { x: 3, row: 2, health: 1000 });
    const time = untilBoom(battle);
    expect(fading).toHaveLength(1);
    // brotar, paciência, contagem e preparo
    expect(time).toBeCloseTo(1.2 + 4 + 2 + 0.3, 1);
    expect(beside.health).toBeCloseTo(1000 - 400 * 0.3);
  });

  it('de quem está no fim, só conta a vida que ele ainda tinha', () => {
    const battle = meet(4.3, { health: 4 });
    run(battle, 1.5);
    expect(drained[0].full).toBeCloseTo(0.04);
    expect(log).toContain('zombieDied');
  });

  it('continua absorvendo durante a contagem e pode encher antes do fim', () => {
    const battle = meet(8);
    const [target] = battle.zombies;
    clone(battle, { x: 4, health: 20 });
    run(battle, 5.5);
    expect(fading).toHaveLength(1);
    target.x = 4;
    clone(battle, { x: 4, health: 1000 });
    clone(battle, { x: 4, health: 1000 });
    clone(battle, { x: 4, health: 1000 });
    expect(untilBoom(battle)).toBeLessThan(1.5);
  });

  it('a porta não segura um fantasma, nem ao absorver nem na explosão', () => {
    extra.push({ ...zombie, id: 'porta', speed: 0, health: 1000, shield: true });
    const battle = meet(8);
    const door = clone(battle, { x: 4, stats: extra[1] });
    untilBoom(battle);
    expect(door.health).toBeLessThan(1000 - 200);
  });

  it('não alcança quem voa', () => {
    const battle = meet(4.3, { flying: true });
    run(battle, 3);
    expect(drained).toEqual([]);
  });

  it('se for comida antes de encher, não explode', () => {
    const battle = meet(3.3, { health: 100_000 });
    const stats = { ...zombie, speed: 0, bite: { damage: 300, every: 0.5 } };
    Object.assign(battle.zombies[0], { stats });
    run(battle, 10);
    expect(battle.plants).toEqual([]);
    expect(log).not.toContain('exploded');
  });

  it('se sair do gramado antes, não explode', () => {
    const battle = meet(4.3);
    run(battle, 2);
    battle.dig({ col: 3, row: 1 });
    run(battle, 8);
    expect(log).not.toContain('exploded');
    expect(battle.zombies[0].health).toBeGreaterThan(900);
  });
});

describe('planta que lança um tornado de fogo', () => {
  /** Parados, para o fogo ter tempo de queimar cada um por inteiro. */
  const still: ZombieStats = { ...zombie, id: 'parado', health: 1000, speed: 0 };
  const door: ZombieStats = { ...still, id: 'porta', shield: true };
  beforeEach(() => {
    log = [];
    extra = [still, door];
  });

  /** O gramado com a planta na coluna `col` e um zumbi em cada posição pedida. */
  function faceFrom(col: number, ...targets: [kind: string, x: number][]) {
    const battle = start({ waves: [{ at: 0, zombies: targets.map(([kind]) => kind) }] });
    battle.plant('chama', at(col));
    run(battle, 1 / 60);
    const zombies = [...battle.zombies];
    targets.forEach(([, x], i) => Object.assign(zombies[i], { x }));
    return { battle, zombies };
  }
  const face = (...targets: [string, number][]) => faceFrom(0, ...targets);
  const lost = ({ health }: ZombieInBattle) => 1000 - health;

  it('o tornado acerta todos da fileira com a mesma força', () => {
    const { battle, zombies } = face(['parado', 2], ['parado', 4], ['parado', 6], ['parado', 8]);
    const hits: string[] = [];
    battle.events.on('shotLanded', ({ zombieId, stops }) => hits.push(`${zombieId} ${stops}`));
    run(battle, 4);
    expect(hits).toEqual(zombies.map(({ id }) => `${id} false`));
  });

  it('o caminho queima 20 por segundo, por 3 segundos, e apaga', () => {
    const { battle, zombies } = face(['parado', 3], ['parado', 7]);
    run(battle, 6.5);
    expect(zombies.map(lost)).toEqual([30 + 60, 30 + 60]);
  });

  it('o fogo começa onde o tornado já passou', () => {
    const { battle, zombies } = face(['parado', 1], ['parado', 8]);
    while (!lost(zombies[0])) run(battle, 1 / 60);
    run(battle, 1);
    expect(lost(zombies[0])).toBeGreaterThan(30);
    expect(lost(zombies[1])).toBe(0);
  });

  it('queima também quem pisa depois que o tornado passou', () => {
    const { battle, zombies } = face(['parado', 2]);
    while (!lost(zombies[0])) run(battle, 1 / 60);
    zombies[0].x = 8.5;
    run(battle, 2);
    const before = lost(zombies[0]);
    zombies[0].x = 6;
    run(battle, 1);
    expect(lost(zombies[0])).toBeGreaterThan(before);
  });

  it('atravessa a porta', () => {
    const { battle, zombies } = face(['porta', 3]);
    run(battle, 6.5);
    expect(lost(zombies[0])).toBe(90);
  });

  it('ataca quem vem de balão: o tornado estoura, e ele cai no fogo', () => {
    const { battle, zombies } = face(['balao', 6]);
    // o tornado deste teste tira 30
    zombies[0].balloon = 30;
    while (zombies[0].flying && battle.time < 10) run(battle, 1 / 60);
    expect(zombies[0]).toMatchObject({ flying: false, health: 100 });
    run(battle, 2);
    expect(zombies[0].health).toBeLessThan(100);
  });

  it('o fogo do chão não alcança quem continua voando', () => {
    const { battle, zombies } = face(['balao', 6]);
    run(battle, 4);
    expect(zombies[0]).toMatchObject({ flying: true, balloon: 20, health: 100 });
  });

  it('não queima quem está atrás dela', () => {
    const behind = faceFrom(3, ['parado', 6], ['parado', 1]);
    run(behind.battle, 3);
    expect(lost(behind.zombies[1])).toBe(0);
  });

  it('o fogo continua mesmo se ela for comida depois de lançar', () => {
    const { battle, zombies } = face(['parado', 4]);
    while (!lost(zombies[0])) run(battle, 1 / 60);
    battle.dig(at(0));
    run(battle, 4);
    expect(lost(zombies[0])).toBe(90);
  });

  it('quem cai no fogo cai queimado, e avisa que foi pelo fogo', () => {
    const { battle, zombies } = face(['parado', 4]);
    zombies[0].health = 50;
    const causes: string[] = [];
    battle.events.on('zombieHurt', ({ cause }) => causes.push(cause));
    battle.events.on('zombieDied', ({ cause }) => causes.push(cause));
    run(battle, 5);
    expect(causes).toEqual(['hit', 'burn', 'burn']);
  });
});

describe('planta que congela', () => {
  beforeEach(() => {
    log = [];
    extra = [];
  });

  const quiet = { waves: [{ at: 1, zombies: ['zumbi'] }] };
  /** Um zumbi a `x` do começo do gramado e o gelo já brotado na coluna 5. */
  const meet = (x: number, level: Partial<BattleLevel> = quiet, garden: GardenMap = map) => {
    const battle = start(level, garden);
    run(battle, 1.1);
    Object.assign(battle.zombies[0], { x, row: 0 });
    battle.plant('gelo', at(5));
    return battle;
  };
  const clone = (battle: Battle, changes: Partial<ZombieInBattle>) => {
    const other = { ...battle.zombies[0], id: `outro-${battle.zombies.length}`, ...changes };
    battle.zombies.push(other);
    return other;
  };

  it('espera o zumbi chegar, congela e some, sem ferir', () => {
    const battle = meet(8);
    run(battle, 2);
    expect(log).toEqual([]);
    const [zombie] = battle.zombies;
    zombie.x = 5.7;
    run(battle, 0.35);
    expect(log).toEqual(['exploded']);
    expect(battle.plants).toEqual([]);
    expect(zombie.health).toBe(zombie.stats.health);
    expect(zombie.frozen).toBeGreaterThan(5.9);
  });

  it('parado por 6 segundos, depois anda na metade da velocidade por 10 e volta ao normal', () => {
    const battle = meet(5.7);
    const [zombie] = battle.zombies;
    for (let i = 0; i < 120 && !zombie.frozen; i++) run(battle, 1 / 60);
    const { x } = zombie;
    const { speed } = zombie.stats;
    run(battle, 5.9);
    expect(zombie.x).toBe(x);
    expect(speedOf(zombie)).toBe(0);
    run(battle, 0.2);
    expect(speedOf(zombie)).toBeCloseTo(speed / 2);
    const slow = zombie.x;
    run(battle, 4);
    expect(slow - zombie.x).toBeCloseTo((speed / 2) * 4, 3);
    run(battle, 6);
    expect(speedOf(zombie)).toBeCloseTo(speed);
  });

  it('pega todos os que estão no quadrado, e só eles', () => {
    const battle = meet(5.7, quiet, { ...map, grid: { ...map.grid, rows: 2 } });
    const near = clone(battle, { x: 4.9 });
    const far = clone(battle, { x: 6.6 });
    const beside = clone(battle, { row: 1 });
    run(battle, 1.5);
    expect(battle.zombies[0].frozen).toBeGreaterThan(0);
    expect(near.frozen).toBeGreaterThan(0);
    expect(far.frozen).toBe(0);
    expect(beside.frozen).toBe(0);
  });

  it('a porta não protege do frio', () => {
    extra = [{ ...zombie, id: 'porta', shield: true }];
    const battle = meet(5.7, { waves: [{ at: 1, zombies: ['porta'] }] });
    run(battle, 1.5);
    expect(battle.zombies[0].frozen).toBeGreaterThan(0);
  });

  it('quem voa passa por cima, e ela continua esperando', () => {
    const battle = meet(5.7, { waves: [{ at: 1, zombies: ['balao'] }] });
    battle.zombies[0].flying = true;
    run(battle, 1.5);
    expect(log).not.toContain('exploded');
    expect(battle.plants).toHaveLength(1);
  });

  it('quem ainda tem a vara salta por cima sem gastá-la', () => {
    extra = [{ ...zombie, id: 'saltador', vault: { speed: 0.4, reach: 0.75, time: 1 } }];
    const battle = meet(7, { waves: [{ at: 1, zombies: ['saltador'] }] });
    run(battle, 5.5);
    expect(battle.zombies[0]).toMatchObject({ hasPole: false, frozen: 0 });
    expect(battle.plants).toHaveLength(1);
  });

  it('gelado, ele morde na metade do ritmo', () => {
    const bites = (chilled: number) => {
      const battle = start(quiet);
      run(battle, 1.1);
      Object.assign(battle.zombies[0], { x: 3.5, chilled, chill: { pace: 0.5, time: 10 } });
      let count = 0;
      battle.events.on('bitten', () => count++);
      battle.plant('muro', at(3));
      run(battle, 4.1);
      return count;
    };
    expect(bites(100)).toBe(bites(0) / 2);
  });

  it('congela o gigante no meio do golpe, e a planta de trás se salva', () => {
    const battle = meet(5.7, { waves: [{ at: 1, zombies: ['gigante'] }] });
    run(battle, 1.5);
    expect(log).toEqual(['exploded']);
    const [big] = battle.zombies;
    expect(big.smashIn).toBeGreaterThan(0);
    const left = big.smashIn;
    run(battle, 5);
    expect(big.smashIn).toBe(left);
  });

  it('um segundo gelo recomeça a contagem', () => {
    const battle = meet(5.7);
    run(battle, 5.5);
    expect(battle.plant('gelo', at(5))).toBe('ok');
    run(battle, 1.5);
    expect(battle.zombies[0].frozen).toBeGreaterThan(5);
  });
});
