import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkPlacement } from '@/domain/placement';
import type { PlacedPlant } from '@/domain/types';
import { createRandom } from '@/core/random';
import type { Cell } from '@/domain/types';
import { Battle } from '@/domain/battle/Battle';
import type { BattleLevel, Wave } from '@/domain/battle/types';
import { BATTLE_SOUNDS } from './battle/sounds';
import { INTERACTION_SOUNDS, INTERACTIONS } from './interactions';
import { CARD_SLOTS, LEVELS, suggestedCards } from './levels';
import { FAMILIES } from './families';
import { getSpecies, PLANTS } from './plants';
import { getScenario, SCENARIOS } from './scenarios';
import { getZombie, ZOMBIES } from './zombies';

/** Sol que pode sobrar no fim de uma fase: umas duas plantas. */
const MAX_SPARE_SUN = 350;

/** Quadrados que um zumbi comum anda enquanto a mina arma, com folga para ela alcançá-lo. */
const ZOMBIE_WALK_WHILE_ARMING = 3.8;

const unique = (values: string[]) => new Set(values).size === values.length;

// conferem todo conteúdo novo sozinhos, sem precisar escrever um teste por planta
describe('conteúdo do jogo', () => {
  it('o dia passa ao longo do capítulo, sem voltar atrás e sem mudar o gramado', () => {
    const hours = LEVELS.map(({ scenarioId }) => scenarioId);
    const changes = hours.filter((id, i) => id !== hours[i - 1]);
    expect(changes).toHaveLength(3);
    expect(unique(changes)).toBe(true);
    const grids = changes.map((id) => JSON.stringify(getScenario(id).grid));
    expect(new Set(grids).size).toBe(1);
  });

  it('não tem ids repetidos', () => {
    expect(unique(PLANTS.map(({ id }) => id))).toBe(true);
    expect(unique(SCENARIOS.map(({ id }) => id))).toBe(true);
    expect(unique(INTERACTIONS.map(({ id }) => id))).toBe(true);
  });

  it.each(PLANTS)('$name vive no próprio lugar favorito', ({ habitat }) => {
    expect(habitat.lives).toContain(habitat.favorite);
  });

  it.each(PLANTS)('$name sabe explicar por que recusa um terreno', ({ habitat, refusal }) => {
    if (habitat.lives.length < 2) expect(refusal).toBeTruthy();
  });

  it.each(PLANTS)('$name tem os sons das ações comuns', ({ sounds, habitat }) => {
    expect(Object.keys(sounds)).toEqual(expect.arrayContaining(['happy', 'hurt', 'planted']));
    if (habitat.lives.includes('water')) expect(sounds).toHaveProperty('splash');
  });

  it('todos os arquivos de som existem', () => {
    const banks = [...PLANTS.map(({ sounds }) => sounds), INTERACTION_SOUNDS, BATTLE_SOUNDS];
    const files = banks.flatMap((bank) => Object.values(bank).flatMap((sound) => sound.files));
    expect(files.filter((file) => !existsSync(`public/${file}`))).toEqual([]);
  });

  it.each(SCENARIOS)('$name começa com plantas em lugares válidos', ({ starters, ...map }) => {
    const plants: PlacedPlant[] = [];
    for (const { speciesId, cell } of starters) {
      expect(checkPlacement(map, plants, getSpecies(speciesId), cell)).toBe('ok');
      plants.push({ id: speciesId, speciesId, cell, landCell: cell });
    }
  });
});

/** Perfura ou arremessa por cima: fere o zumbi-porta. */
const passesDoor = (id: string) => {
  const { attack } = getSpecies(id).battle;
  return attack?.kind === 'lob' || (attack?.kind === 'shot' && !!attack.pierce);
};

/** Cada fase com as plantas que se levam para ela. Na esteira, com as que ela entrega. */
const GAMES = LEVELS.map((level, i) => ({
  level,
  hand: level.conveyor ? level.cards : suggestedCards(i + 1),
}));

describe('as dez fases', () => {
  const count = (waves: readonly Wave[], kind: string) =>
    waves.flatMap(({ zombies }) => zombies).filter((id) => id === kind).length;
  const flags = (level: BattleLevel) => level.waves.filter(({ huge }) => huge);

  it('são dez, e qualquer planta pode ser escolhida em todas, menos na de esteira', () => {
    expect(LEVELS).toHaveLength(10);
    for (const { cards } of LEVELS.slice(0, 9)) {
      expect(new Set(cards)).toEqual(new Set(PLANTS.map(({ id }) => id)));
    }
  });

  it('todas começam com 50 de sol, menos a de esteira, que não usa sol', () => {
    expect(LEVELS.map(({ startingSun }) => startingSun)).toEqual([...Array(9).fill(50), 0]);
  });

  it('só a fase 10 tem quatro bandeiras, e só ela é de esteira', () => {
    const many = LEVELS.map((level) => flags(level).length);
    expect(many[4]).toBe(3);
    expect(many[9]).toBe(4);
    many.slice(0, 9).forEach((total) => expect(total).toBeLessThanOrEqual(3));
    expect(LEVELS.map(({ conveyor }) => !!conveyor).indexOf(true)).toBe(9);
  });

  it('o gigante só aparece na última bandeira da 5 e na bandeira 3 da 10', () => {
    LEVELS.forEach((level, i) => {
      const expected = i === 4 ? [0, 0, 1] : i === 9 ? [0, 0, 1, 0] : flags(level).map(() => 0);
      expect(flags(level).map((wave) => count([wave], 'gigante'))).toEqual(expected);
      expect(count(level.waves, 'gigante')).toBe(expected.reduce((a, b) => a + b, 0));
    });
  });

  it('o chefão só vem na última bandeira da 10, sozinho', () => {
    const last = LEVELS[9].waves.at(-1)!;
    expect(count([last], 'es-garg-ot')).toBe(1);
    expect(
      count(
        LEVELS.flatMap(({ waves }) => waves),
        'es-garg-ot',
      ),
    ).toBe(1);
  });

  it('o chefão tem muito mais vida que o gigante e anda bem mais devagar', () => {
    const [boss, giant] = [getZombie('es-garg-ot'), getZombie('gigante')];
    expect(boss.health).toBeGreaterThan(giant.health * 3);
    expect(boss.speed).toBeLessThanOrEqual(giant.speed / 2);
    expect(boss.boss!.fury.below).toBe(0.2);
    expect(boss.boss!.spit.reach).toBe(4);
  });

  it.each(LEVELS)('$name: o zumbi padrão é o mais comum', ({ waves }) => {
    for (const { id } of ZOMBIES.filter(({ id }) => id !== 'zumbi-basico')) {
      expect(count(waves, 'zumbi-basico')).toBeGreaterThan(count(waves, id));
    }
  });

  it('toda grande horda traz um zumbi-bandeira, e ele só vem nelas', () => {
    for (const { waves } of LEVELS) {
      for (const wave of waves) expect(count([wave], 'zumbi-bandeira')).toBe(wave.huge ? 1 : 0);
    }
  });

  it('o zumbi-porta vem da fase 8 em diante, e sempre há planta que passe pela porta', () => {
    const doors = GAMES.map(({ level }) => count(level.waves, 'zumbi-porta'));
    expect(doors.slice(0, 7)).toEqual(Array(7).fill(0));
    doors.slice(7).forEach((total) => expect(total).toBeGreaterThan(0));
    for (const { hand } of GAMES.slice(7)) expect(hand.some(passesDoor)).toBe(true);
  });

  it('o gigante leva um zumbinho e o lança quatro quadrados à frente, com metade da vida', () => {
    expect(getZombie('gigante').rider).toMatchObject({ zombie: 'zumbinho', below: 0.5, ahead: 4 });
  });

  it('o zumbinho tem metade da vida do padrão', () => {
    expect(getZombie('zumbinho').health).toBe(getZombie('zumbi-basico').health / 2);
  });
});

describe.each(GAMES)('fase $level.name', ({ level, hand }) => {
  const start = (seed: number) => {
    const battle = new Battle({
      level,
      map: getScenario(level.scenarioId),
      findPlant: getSpecies,
      findZombie: getZombie,
      random: createRandom(seed),
    });
    battle.begin(hand);
    return battle;
  };
  const run = (battle: Battle, play: () => void) => {
    while (battle.status === 'playing' && battle.time < 600) {
      battle.update(0.05);
      play();
    }
    return battle;
  };

  it('usa só o que existe', () => {
    expect(SCENARIOS.map(({ id }) => id)).toContain(level.scenarioId);
    if (level.slots) expect(hand).toHaveLength(CARD_SLOTS);
    level.cards.forEach((id) => expect(getSpecies(id)).toBeTruthy());
    level.waves.forEach(({ zombies }) =>
      zombies.forEach((id) => expect(getZombie(id)).toBeTruthy()),
    );
  });

  it('não se vence sem plantar', () => {
    expect(run(start(1), () => {}).status).toBe('lost');
  });

  /** Joga a fase inteira, com uma jogada a cada `pace` segundos. */
  const playThrough = (seed: number, pace: number, move: (battle: Battle) => void) => {
    const battle = start(seed);
    let ready = 0;
    return run(battle, () => {
      if (battle.time < ready) return;
      ready = battle.time + pace;
      move(battle);
    });
  };
  /** O que ela faz na fileira: ataca, explode uma vez, só dá sol ou só segura os zumbis. */
  const roleOf = (id: string) => {
    const { attack, sun } = getSpecies(id).battle;
    if (attack) return attack.kind === 'mine' ? 'mine' : 'attack';
    return sun ? 'sun' : 'wall';
  };
  type Role = ReturnType<typeof roleOf>;
  const plantAt = (battle: Battle, cell: Cell, role: Role = 'attack') => {
    const card = hand.find((id) => roleOf(id) === role && battle.check(id, cell) === 'ok');
    return !!card && battle.plant(card, cell) === 'ok';
  };

  /**
   * Não é rápida, mas olha o gramado: enche a primeira coluna de girassóis aos poucos, reforça a
   * fileira que está pior, até a coluna `cols`, e põe uma noz na frente de quem já está atirando. Onde
   * quase não há defesa, enterra uma mina longe o bastante para ela armar antes de o zumbi chegar.
   */
  const playWithCare = (seed: number, cols: number, pace = 3, closest = { x: 9 }) =>
    playThrough(seed, pace, (battle) => {
      closest.x = Math.min(closest.x, ...battle.zombies.map(({ x }) => x));
      battle.drops.slice(0, 3).forEach(({ id }) => battle.collect(id));
      const inRow = (row: number, role: Role) =>
        battle.plants.filter(
          ({ cell, speciesId }) => cell.row === row && roleOf(speciesId) === role,
        ).length;
      const zombies = (row: number) => battle.zombies.filter((zombie) => zombie.row === row).length;
      const danger = (row: number) => zombies(row) * 2 - inRow(row, 'attack');
      // quem mira no alto, quem arremessa e o tornado resolvem um balão, e precisam estar atrás dele
      const reachesBalloon = ({ speciesId }: { speciesId: string }) => {
        const { attack } = getSpecies(speciesId).battle;
        return attack?.kind === 'lob' || (attack?.kind === 'shot' && !!(attack.sky || attack.tall));
      };
      for (const { row, x } of battle.zombies.filter(({ flying }) => flying)) {
        if (battle.plants.some((plant) => plant.cell.row === row && reachesBalloon(plant)))
          continue;
        const card = hand.find((speciesId) => reachesBalloon({ speciesId }));
        const behind = Array.from({ length: 9 }, (_, col) => col).filter((col) => col < x - 1);
        if (card && behind.some((col) => battle.plant(card, { col, row }) === 'ok')) return;
        // guarda o sol para ele
        if (card && !level.conveyor && battle.sun < getSpecies(card).battle.cost) return;
      }
      // ervilha não passa pela porta: aquela fileira precisa de quem perfura ou arremessa
      for (const { row, x } of battle.zombies.filter(({ stats }) => stats.shield)) {
        const ready = battle.plants.filter(
          (plant) => plant.cell.row === row && passesDoor(plant.speciesId),
        );
        const doors = battle.zombies.filter((each) => each.row === row && each.stats.shield);
        if (ready.length >= Math.min(2, doors.length)) continue;
        const behind = [1, 2, 3, 4, 5, 6].filter((col) => col < x - 1);
        const cards = hand.filter(passesDoor);
        if (cards.some((id) => behind.some((col) => battle.plant(id, { col, row }) === 'ok')))
          return;
      }
      // na esteira não dá para pedir um na hora: deixa um em cada fileira
      const lookout = level.conveyor && battle.belt.find(reachesBalloon);
      const unwatched = [0, 1, 2, 3, 4].filter(
        (row) => !battle.plants.some((plant) => plant.cell.row === row && reachesBalloon(plant)),
      );
      if (
        lookout &&
        unwatched.some((row) =>
          [1, 2, 3, 0].some((col) => battle.plant(lookout.speciesId, { col, row }) === 'ok'),
        )
      )
        return;
      const rows = [0, 1, 2, 3, 4].sort((a, b) => danger(b) - danger(a));
      const suns = battle.plants.filter(({ speciesId }) => roleOf(speciesId) === 'sun').length;
      const needsWall = (row: number) =>
        zombies(row) > 0 && inRow(row, 'attack') > 0 && !inRow(row, 'wall');
      const front = cols + 1;
      if (rows.some((row) => needsWall(row) && plantAt(battle, { col: front, row }, 'wall')))
        return;
      const mineSpot = (row: number): Cell | null => {
        const xs = battle.zombies.filter((zombie) => zombie.row === row).map(({ x }) => x);
        if (!xs.length || inRow(row, 'mine') || inRow(row, 'attack') >= 2) return null;
        const col = Math.floor(Math.min(...xs) - ZOMBIE_WALK_WHILE_ARMING);
        return col >= 1 ? { col: Math.min(col, 8), row } : null;
      };
      const mines = rows.map(mineSpot).filter((cell) => cell !== null);
      if (mines.some((cell) => plantAt(battle, cell, 'mine'))) return;
      const wantsSun = suns <= (battle.plants.length - suns) * 2 + 1;
      if (wantsSun && rows.toReversed().some((row) => plantAt(battle, { col: 0, row }, 'sun')))
        return;
      const free = Array.from({ length: cols }, (_, i) => i + 1);
      if (rows.some((row) => free.some((col) => plantAt(battle, { col, row })))) return;
      // esteira cheia para de andar: usa a carta parada onde couber
      const { conveyor } = level;
      if (!conveyor || battle.belt.length < conveyor.capacity) return;
      const anywhere = Array.from({ length: 8 }, (_, i) => 7 - i);
      const [{ speciesId }] = battle.belt;
      rows.some((row) => anywhere.some((col) => battle.plant(speciesId, { col, row }) === 'ok'));
    });

  it.each([1, 2, 3, 4, 5, 6])('dá para vencer com atenção (sorteio %i)', (seed) => {
    expect(playWithCare(seed, 5).status).toBe('won');
  });

  it('quem joga devagar ainda vence na maioria das vezes', () => {
    const games = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => playWithCare(seed, 5, 4.5));
    expect(games.filter(({ status }) => status === 'won').length).toBeGreaterThanOrEqual(5);
  });

  it.runIf(level === LEVELS.at(-1))('a última fase aperta: os zumbis passam do meio', () => {
    const games = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const closest = { x: 9 };
      playWithCare(seed, 5, 3, closest);
      return closest.x;
    });
    expect(games.reduce((sum, x) => sum + x, 0) / games.length).toBeLessThan(3);
  });

  // com sol sobrando, escolher o que plantar deixa de importar
  it.each([1, 2, 3, 4, 5, 6])('não sobra sol demais (sorteio %i)', (seed) => {
    expect(playWithCare(seed, 7).sun).toBeLessThanOrEqual(MAX_SPARE_SUN);
  });

  // nunca olha para os zumbis: só enche o gramado. As primeiras fases perdoam isso
  it.runIf(LEVELS.findIndex(({ id }) => id === level.id) < 2).each([1, 2, 3, 4, 5, 6])(
    'dá para vencer distraído (sorteio %i)',
    (seed) => {
      let next = 0;
      const { status } = playThrough(seed, 1.5, (battle) => {
        if (battle.drops[0]) battle.collect(battle.drops[0].id);
        if (plantAt(battle, { col: Math.floor(next / 5) * 2, row: [2, 1, 3, 0, 4][next % 5] }))
          next++;
      });
      expect(status).toBe('won');
    },
  );
});

describe('Gelevilha', () => {
  const { cost, attack } = getSpecies('gelevilha').battle;
  const ice = getSpecies('alfaceberg').battle.attack;

  it('custa 175, tira 20 e deixa os zumbis lentos', () => {
    expect(cost).toBe(175);
    expect(attack).toMatchObject({ kind: 'shot', damage: 20, chill: { pace: 0.5 } });
  });

  it('a cada nove disparos, o próximo congela como a Alfaceberg', () => {
    if (attack?.kind !== 'shot' || ice?.kind !== 'freeze') throw new Error('ataque trocado');
    expect(attack.charge!.after).toBe(9);
    expect(attack.charge).toMatchObject({ hold: ice.hold, chill: ice.chill });
  });
});

describe('famílias', () => {
  const FAMILY_OF: Record<string, string> = {
    'dispara-ervilha': 'pea',
    duplaervilha: 'pea',
    'pimenta-fantasma': 'fire',
    'folha-infernal': 'fire',
    'batata-mina': 'explosive',
    alfaceberg: 'ice',
    gelevilha: 'ice',
    carnivora: 'strength',
    girassol: 'sun',
    'dispara-ervilha-solar': 'sun',
    noz: 'defense',
    'repolho-pulta': 'launcher',
    'emaranhalga-lancadora': 'launcher',
    cacto: 'piercing',
  };

  it('cada planta está na família combinada', () => {
    expect(Object.fromEntries(PLANTS.map(({ id, family }) => [id, family]))).toEqual(FAMILY_OF);
  });

  it('cada família tem um fundo só dela', () => {
    const backs = Object.values(FAMILIES).map(({ colors }) => colors.join());
    expect(new Set(backs).size).toBe(backs.length);
  });
});

describe('zumbi do balão', () => {
  const lifeOfBalloon = getZombie('zumbi-do-balao').balloon!.health;

  it('o balão tem 50 de vida', () => {
    expect(lifeOfBalloon).toBe(50);
  });

  it.each(['repolho-pulta', 'emaranhalga-lancadora', 'folha-infernal'])(
    '%s o alcança e estoura de uma vez',
    (id) => {
      const { attack } = getSpecies(id).battle;
      expect(attack?.kind === 'lob' || (attack?.kind === 'shot' && attack.tall)).toBe(true);
      expect(attack && 'damage' in attack && attack.damage).toBeGreaterThanOrEqual(lifeOfBalloon);
    },
  );
});

describe('Alfaceberg', () => {
  it('custa 25, congela por 6 segundos e deixa 50% mais lento por 10', () => {
    const { cost, attack } = PLANTS.find(({ id }) => id === 'alfaceberg')!.battle;
    expect(cost).toBe(25);
    expect(attack).toMatchObject({ kind: 'freeze', hold: 6, chill: { pace: 0.5, time: 10 } });
  });
});

describe('Folha Infernal', () => {
  it('custa 225, volta em 20 segundos e lança a cada 6 um tornado que queima o caminho por 3', () => {
    const { cost, recharge, attack } = PLANTS.find(({ id }) => id === 'folha-infernal')!.battle;
    expect(cost).toBe(225);
    expect(recharge).toBe(20);
    expect(attack).toMatchObject({
      kind: 'shot',
      every: 6,
      pierce: { targets: Infinity, loss: 0 },
      trail: { damage: 20, time: 3 },
    });
  });
});

describe('Pimenta-fantasma', () => {
  it('custa 75, volta em 10 segundos e suga quem está até 2 quadrados à frente', () => {
    const { cost, recharge, attack } = PLANTS.find(({ id }) => id === 'pimenta-fantasma')!.battle;
    expect(cost).toBe(75);
    expect(recharge).toBe(10);
    // o meio quadrado a mais leva até a borda do segundo
    expect(attack).toMatchObject({ kind: 'drain', reach: 2.5 });
  });
});
