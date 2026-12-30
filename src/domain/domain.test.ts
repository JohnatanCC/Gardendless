import { describe, expect, it } from 'vitest';
import { comfort } from './comfort';
import { areNeighbours, cellAt, cellCenter, nearestCell, terrainAt } from './grid';
import { checkPlacement, findFreeCell } from './placement';
import { deliverNewPlants, restorePlants } from './save';
import type { GardenMap, PlacedPlant, PlantRules } from './types';

const map: GardenMap = {
  grid: { cols: 9, rows: 5, tile: 1.3 },
  water: [
    { col: 7, row: 2 },
    { col: 8, row: 2 },
  ],
};

const waterPlant: PlantRules = {
  id: 'alga',
  name: 'Alga',
  traits: ['catapult'],
  habitat: { favorite: 'water', lives: ['land', 'water'] },
};

const landPlant: PlantRules = {
  id: 'sol',
  name: 'Sol',
  traits: ['pea'],
  habitat: { favorite: 'land', lives: ['land'] },
};

const placed = (id: string, speciesId: string, col: number, row: number): PlacedPlant => ({
  id,
  speciesId,
  cell: { col, row },
  landCell: { col, row },
});

describe('grid', () => {
  it('vai do quadrado para o mundo e volta', () => {
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 9; col++) {
        const { x, z } = cellCenter(map.grid, { col, row });
        expect(cellAt(map.grid, x, z)).toEqual({ col, row });
      }
    }
    expect(cellAt(map.grid, 99, 0)).toBeNull();
  });

  it('vizinhas são só as de lado, da frente e de trás', () => {
    const center = { col: 3, row: 2 };
    expect(areNeighbours(center, { col: 2, row: 2 })).toBe(true);
    expect(areNeighbours(center, { col: 3, row: 3 })).toBe(true);
    expect(areNeighbours(center, { col: 4, row: 3 })).toBe(false);
    expect(areNeighbours(center, center)).toBe(false);
  });

  it('acha o quadrado mais próximo que serve', () => {
    const cell = nearestCell(map.grid, { col: 8, row: 2 }, (c) => terrainAt(map, c) === 'land');
    expect(cell).toEqual({ col: 8, row: 1 });
    expect(nearestCell(map.grid, { col: 0, row: 0 }, () => false)).toBeNull();
  });
});

describe('plantar', () => {
  const plants = [placed('a', 'alga', 3, 2), placed('b', 'sol', 2, 2)];

  it('recusa fora do jardim, ocupado e terreno errado', () => {
    expect(checkPlacement(map, plants, landPlant, { col: 9, row: 0 })).toBe('outside');
    expect(checkPlacement(map, plants, landPlant, { col: 3, row: 2 })).toBe('occupied');
    expect(checkPlacement(map, plants, landPlant, { col: 7, row: 2 })).toBe('wrong-terrain');
    expect(checkPlacement(map, plants, waterPlant, { col: 7, row: 2 })).toBe('ok');
  });

  it('replantar no próprio lugar é permitido', () => {
    expect(checkPlacement(map, plants, waterPlant, { col: 3, row: 2 }, 'a')).toBe('ok');
  });

  it('procura água livre e desiste quando não há', () => {
    expect(findFreeCell(map, plants, 'water', { col: 3, row: 2 })).toEqual({ col: 7, row: 2 });
    const full = [placed('x', 'alga', 7, 2), placed('y', 'alga', 8, 2)];
    expect(findFreeCell(map, full, 'water', { col: 0, row: 0 })).toBeNull();
  });
});

describe('conforto', () => {
  it('a planta fica viva no terreno favorito', () => {
    expect(comfort(waterPlant, { terrain: 'water' })).toBe(1);
    expect(comfort(waterPlant, { terrain: 'land' })).toBe(0);
    expect(comfort(landPlant, { terrain: 'land' })).toBe(1);
  });
});

describe('save', () => {
  const findRules = (id: string) => [waterPlant, landPlant].find((rules) => rules.id === id);

  it('guarda o que é válido e descarta o resto', () => {
    const good = placed('a', 'alga', 7, 2);
    const restored = restorePlants(
      [
        { ...good, landCell: { col: 1, row: 1 } },
        placed('b', 'espécie-que-não-existe', 0, 0),
        placed('c', 'sol', 8, 2), // na água, e ela não nada
        placed('d', 'sol', 7, 2), // lugar ocupado
        placed('a', 'sol', 0, 0), // id repetido
        { id: 'e', speciesId: 'sol' },
        null,
      ],
      map,
      findRules,
    );
    expect(restored).toEqual([{ ...good, landCell: { col: 1, row: 1 } }]);
  });

  it('aguenta lixo', () => {
    expect(restorePlants(undefined, map, findRules)).toEqual([]);
    expect(restorePlants('oi', map, findRules)).toEqual([]);
  });

  it('entrega planta nova sem mexer nas que já estavam', () => {
    const garden = [placed('a', 'alga', 5, 2)];
    const starters = [
      { speciesId: 'alga', cell: { col: 0, row: 0 } },
      { speciesId: 'sol', cell: { col: 5, row: 2 } }, // o lugar dela já está ocupado
    ];
    const [first, arrived, ...rest] = deliverNewPlants(garden, map, starters, ['alga']);
    expect(first).toEqual(garden[0]);
    expect(arrived.speciesId).toBe('sol');
    expect(areNeighbours(arrived.cell, { col: 5, row: 2 })).toBe(true);
    expect(rest).toEqual([]);
    expect(deliverNewPlants(garden, map, starters, ['alga', 'sol'])).toEqual(garden);
  });
});
