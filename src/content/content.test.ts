import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkPlacement } from '@/domain/placement';
import type { PlacedPlant } from '@/domain/types';
import { INTERACTION_SOUNDS, INTERACTIONS } from './interactions';
import { getSpecies, PLANTS } from './plants';
import { SCENARIOS } from './scenarios';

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
    const banks = [...PLANTS.map(({ sounds }) => sounds), INTERACTION_SOUNDS];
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
