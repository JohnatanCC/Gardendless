import { describe, expect, it } from 'vitest';
import { PLANTS } from '../plants';
import { ZOMBIES } from '../zombies';
import { PLANT_PAGES, ZOMBIE_PAGES } from '.';
import { plantMeters, zombieMeters } from './meters';

const level = (meters: readonly { label: string; level: number }[], label: string) =>
  meters.find((meter) => meter.label === label)!.level;
const plant = (id: string) => plantMeters(PLANTS.find((item) => item.id === id)!);
const zombie = (id: string) => zombieMeters(ZOMBIES.find((item) => item.id === id)!);

describe('fichas do almanaque', () => {
  it('toda planta e todo zumbi têm página, e nenhuma página sobra', () => {
    expect(Object.keys(PLANT_PAGES).sort()).toEqual(PLANTS.map(({ id }) => id).sort());
    expect(Object.keys(ZOMBIE_PAGES).sort()).toEqual(ZOMBIES.map(({ id }) => id).sort());
  });

  it('as barras vão de 0 a 5', () => {
    const all = [...PLANTS.flatMap(plantMeters), ...ZOMBIES.flatMap(zombieMeters)];
    for (const meter of all) {
      expect(Number.isInteger(meter.level)).toBe(true);
      expect(meter.level).toBeGreaterThanOrEqual(0);
      expect(meter.level).toBeLessThanOrEqual(5);
    }
  });

  it('as barras seguem os números do jogo', () => {
    expect(level(plant('noz'), 'Vida')).toBe(5);
    expect(level(plant('noz'), 'Força')).toBe(0);
    expect(level(plant('girassol'), 'Sol')).toBeGreaterThan(0);
    expect(level(plant('batata-mina'), 'Força')).toBe(5);
    expect(level(plant('duplaervilha'), 'Força')).toBeGreaterThan(
      level(plant('dispara-ervilha'), 'Força'),
    );
    expect(level(zombie('gigante'), 'Vida')).toBe(5);
    expect(level(zombie('zumbinho'), 'Vida')).toBeLessThan(level(zombie('zumbi-basico'), 'Vida'));
    expect(level(zombie('gigante'), 'Passo')).toBeLessThan(level(zombie('zumbi-basico'), 'Passo'));
  });
});
