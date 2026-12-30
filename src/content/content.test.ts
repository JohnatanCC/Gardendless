import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkPlacement } from '@/domain/placement';
import type { PlacedPlant } from '@/domain/types';
import { createRandom } from '@/core/random';
import type { Cell } from '@/domain/types';
import { Battle } from '@/domain/battle/Battle';
import { BATTLE_SOUNDS } from './battle/sounds';
import { INTERACTION_SOUNDS, INTERACTIONS } from './interactions';
import { CARD_SLOTS, LEVELS } from './levels';
import { getSpecies, PLANTS } from './plants';
import { getScenario, SCENARIOS } from './scenarios';
import { getZombie } from './zombies';

const unique = (values: string[]) => new Set(values).size === values.length;

// conferem todo conteúdo novo sozinhos, sem precisar escrever um teste por planta
describe('conteúdo do jogo', () => {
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

describe.each(LEVELS)('fase $name', (level) => {
  const start = (seed: number) =>
    new Battle({
      level,
      map: getScenario(level.scenarioId),
      findPlant: getSpecies,
      findZombie: getZombie,
      random: createRandom(seed),
    });
  const run = (battle: Battle, play: () => void) => {
    while (battle.status === 'playing' && battle.time < 600) {
      battle.update(0.05);
      play();
    }
    return battle.status;
  };

  it('usa só o que existe', () => {
    expect(SCENARIOS.map(({ id }) => id)).toContain(level.scenarioId);
    expect(level.cards.length).toBeLessThanOrEqual(CARD_SLOTS);
    level.cards.forEach((id) => expect(getSpecies(id)).toBeTruthy());
    level.waves.forEach(({ zombies }) =>
      zombies.forEach((id) => expect(getZombie(id)).toBeTruthy()),
    );
  });

  it('não se vence sem plantar', () => {
    expect(run(start(1), () => {})).toBe('lost');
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
  const plantAt = (battle: Battle, cell: Cell) => {
    const card = level.cards.find((id) => battle.check(id, cell) === 'ok');
    return !!card && battle.plant(card, cell) === 'ok';
  };

  // não é rápida, mas olha o gramado: reforça a fileira que está pior
  it.each([1, 2, 3, 4, 5, 6])('dá para vencer com atenção (sorteio %i)', (seed) => {
    const status = playThrough(seed, 3, (battle) => {
      battle.drops.slice(0, 3).forEach(({ id }) => battle.collect(id));
      const danger = (row: number) =>
        battle.zombies.filter((zombie) => zombie.row === row).length * 2 -
        battle.plants.filter(({ cell }) => cell.row === row).length;
      const rows = [0, 1, 2, 3, 4].sort((a, b) => danger(b) - danger(a));
      rows.some((row) => [0, 1, 2, 3, 4].some((col) => plantAt(battle, { col, row })));
    });
    expect(status).toBe('won');
  });

  // nunca olha para os zumbis: só enche o gramado. As primeiras fases perdoam isso
  it.runIf(LEVELS.indexOf(level) < 2).each([1, 2, 3, 4, 5, 6])(
    'dá para vencer distraído (sorteio %i)',
    (seed) => {
      let next = 0;
      const status = playThrough(seed, 1.5, (battle) => {
        if (battle.drops[0]) battle.collect(battle.drops[0].id);
        if (plantAt(battle, { col: Math.floor(next / 5) * 2, row: [2, 1, 3, 0, 4][next % 5] }))
          next++;
      });
      expect(status).toBe('won');
    },
  );
});
