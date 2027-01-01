import { butterflies } from '@/engine/scenery/butterflies';
import { flowerBed } from '@/engine/scenery/flowers';
import { bushes, trees } from '@/engine/scenery/foliage';
import { checkeredLawn, grass, ground, stoneBorder } from '@/engine/scenery/lawn';
import { clouds, hills, sky } from '@/engine/scenery/sky';
import { fence, toolShed } from '@/engine/scenery/structures';
import type { CameraShot, ScenarioDefinition, ScenarioShot, ShotContext } from '../types';
import { BACK_BUSHES, HILLS, SIDE_BUSHES, TREES } from './layout';

const FENCE_Z = -4.12;

function shot(name: ScenarioShot, { tall, focusX, poolCenter }: ShotContext): CameraShot | null {
  switch (name) {
    case 'scene':
      return tall
        ? { position: [focusX + 0.8, 2, 9.6], target: [focusX + 0.4, 1.25, -0.6] }
        : { position: [0, 3.15, 13], target: [0, 1.5, -1] };
    case 'board':
      return tall
        ? { position: [-1.5, 14, 10.8], target: [-1.5, 0, -0.3] }
        : { position: [0, 9.9, 11], target: [0, -0.1, 0.1] };
    case 'battle':
    case 'lineup':
      return null; // as fases acontecem em outro cenário
    case 'pool': {
      // do alto, para a água aparecer por cima de quem está plantado na frente
      if (!poolCenter) return null;
      const { x, z } = poolCenter;
      return tall
        ? { position: [x - 1.2, 4.7, z + 4.5], target: [x, 0.1, z - 0.2] }
        : { position: [x - 1.3, 4.3, z + 4], target: [x - 0.05, 0.2, z - 0.1] };
    }
  }
}

/** O primeiro jardim: gramado de dia, com cerca, casinha e uma piscina pequena. */
export const gramado: ScenarioDefinition = {
  id: 'gramado',
  name: 'Gramado',
  grid: { cols: 9, rows: 5, tile: 1.3 },
  // quadrados vizinhos se juntam sozinhos em uma piscina só
  water: [
    { col: 7, row: 2 },
    { col: 8, row: 2 },
  ],
  starters: [
    { speciesId: 'emaranhalga-lancadora', cell: { col: 3, row: 2 } },
    { speciesId: 'dispara-ervilha-solar', cell: { col: 2, row: 2 } },
    { speciesId: 'carnivora', cell: { col: 5, row: 2 } },
    { speciesId: 'dispara-ervilha', cell: { col: 4, row: 1 } },
    { speciesId: 'girassol', cell: { col: 1, row: 1 } },
    { speciesId: 'noz', cell: { col: 6, row: 3 } },
    { speciesId: 'repolho-pulta', cell: { col: 4, row: 3 } },
    { speciesId: 'batata-mina', cell: { col: 2, row: 3 } },
    { speciesId: 'duplaervilha', cell: { col: 6, row: 1 } },
    { speciesId: 'cacto', cell: { col: 7, row: 3 } },
    { speciesId: 'alfaceberg', cell: { col: 5, row: 4 } },
    { speciesId: 'pimenta-fantasma', cell: { col: 3, row: 4 } },
    { speciesId: 'folha-infernal', cell: { col: 1, row: 4 } },
  ],
  scenery: [
    sky,
    clouds(),
    hills(HILLS),
    trees(TREES),
    toolShed({ x: 4.7, z: -8.1, turn: -0.2, size: 1.15 }),
    bushes(BACK_BUSHES),
    bushes(SIDE_BUSHES),
    fence({ z: FENCE_Z, halfWidth: 15 }),
    ground('#7cc04c'),
    checkeredLawn,
    stoneBorder,
    grass,
    flowerBed({ z: -3.78, halfWidth: 6.5 }),
    butterflies([
      { color: '#ffd24d', home: [-1.6, 1, -1.6] },
      { color: '#ff8fb6', home: [2.2, 1.15, -2] },
      { color: '#ffffff', home: [-5.2, 1.3, -2.3] },
    ]),
  ],
  light: {
    sun: { position: [-6, 9.5, 6.5], color: '#fff1cf', intensity: 2.15 },
    ambient: { sky: '#f3fbff', ground: '#9fc07a', intensity: 1.75 },
  },
  shot,
};
