import { BATTLE_LEAN } from '@/engine/battle/lean';
import { broadLeaves, vine } from '@/engine/scenery/climbers';
import { cottage, hydrant, mailbox, oldCar, daisyPlanter } from '@/engine/scenery/cottage';
import { bushes, trees } from '@/engine/scenery/foliage';
import { lawn } from '@/engine/scenery/lawn';
import { FACING, leaning, posed } from '@/engine/scenery/leaning';
import { floor, hopscotch, ivyBorder, paving, plankFence } from '@/engine/scenery/patio';
import { clouds, hills } from '@/engine/scenery/sky';
import { duskShade, paintedSky, storm } from '@/engine/scenery/storm';
import { battleShot, lineupShot } from '../battleShot';
import type { ScenarioDefinition } from '../types';
import { BIG_TREES, FRONT_BUSHES, HEDGE, HILLS, stormEdge } from './layout';

const GRID = { cols: 9, rows: 5, tile: 1.3 };
/** Onde o chão acaba, no pé da cerca do fundo. */
const HORIZON_Z = -4.55;
const { angle } = BATTLE_LEAN;

type Color = readonly [red: number, green: number, blue: number];

/** O que muda no jardim com a hora: as cores do céu, de baixo para cima, e a luz. */
interface Hour {
  id: string;
  name: string;
  sky: readonly [low: Color, high: Color];
  light: ScenarioDefinition['light'];
}

const MORNING: Hour = {
  id: 'jardim-de-dia',
  name: 'Jardim de dia',
  sky: [
    [0.72, 0.93, 0.97],
    [0.24, 0.66, 0.92],
  ],
  light: {
    sun: { position: [-5, 11.5, 0.5], color: '#fff1cf', intensity: 2.15 },
    ambient: { sky: '#f3fbff', ground: '#a9a6c4', intensity: 1.75 },
  },
};
const AFTERNOON: Hour = {
  id: 'jardim-de-dia-tarde',
  name: 'Jardim à tarde',
  sky: [
    [1, 0.91, 0.66],
    [0.36, 0.7, 0.86],
  ],
  light: {
    sun: { position: [-5, 11.5, 0.5], color: '#ffe0a0', intensity: 2.3 },
    ambient: { sky: '#fff2da', ground: '#b5a3b6', intensity: 1.7 },
  },
};
const SUNSET: Hour = {
  id: 'jardim-de-dia-entardecer',
  name: 'Jardim ao entardecer',
  sky: [
    [1, 0.74, 0.47],
    [0.72, 0.5, 0.72],
  ],
  light: {
    sun: { position: [-5, 11.5, 0.5], color: '#ffcb94', intensity: 2.55 },
    ambient: { sky: '#fff0e0', ground: '#9f90c4', intensity: 1.75 },
  },
};

/**
 * O jardim das batalhas, montado para a câmera fixa: o chão é visto de cima e o resto, de frente.
 * A casa a proteger fica à esquerda; os zumbis saem da névoa, à direita.
 */
const gardenAt = ({ id, name, sky, light }: Hour): ScenarioDefinition => ({
  id,
  name,
  seed: MORNING.id,
  grid: GRID,
  water: [],
  starters: [],
  scenery: [
    leaning(
      { z: HORIZON_Z, angle: FACING },
      paintedSky({ z: -30, dusk: [0.5, 9], day: sky }),
      clouds({ count: 11, size: [0.24, 0.42], height: [1.7, 5.5], depth: -24, limit: 22 }),
      hills(HILLS),
      bushes(HEDGE),
    ),
    floor({ x: [-45, 45], z: [HORIZON_Z, 32] }, '#4c9a58'),
    paving({ x: [-9.2, 15], z: [HORIZON_Z, 3.95] }),
    hopscotch({ x: 0.6, z: -3.92, width: 5.4 }),
    lawn({
      light: ['#8fd163', '#7cc257', '#a3dc76'],
      dark: ['#6fba5b', '#61ab52', '#80c768'],
      strokes: 9,
      details: true,
    }),
    ivyBorder,
    duskShade({ x: [2.6, 16], z: [HORIZON_Z, 32], full: 9.6 }),
    leaning(
      { z: HORIZON_Z, angle },
      plankFence({
        x: [-7.9, 15],
        z: HORIZON_Z,
        height: 1.05,
        colors: ['#a07c86', '#93707c', '#ad8a90'],
      }),
    ),
    leaning({ z: -3.05, angle, lift: 1.1 }, oldCar({ x: -8.3, z: -3.05, size: 0.76 })),
    // a fachada olha para o gramado, como quem vigia os zumbis
    posed(
      { x: -7.75, z: 0.75, lift: 4, up: [-0.5, 0.62], along: [0.3, 0.8] },
      cottage({ x: 0, z: 0, size: 1 }),
    ),
    leaning({ z: 3.3, angle, lift: 6 }, daisyPlanter({ x: -7.75, z: 3.3, size: 0.8 })),
    leaning(
      { z: 4.55, angle, lift: 0.5 },
      plankFence({
        x: [-45, 45],
        z: 4.55,
        height: 0.95,
        colors: ['#7d5f73', '#705468', '#8a6a7c'],
      }),
    ),
    leaning({ z: -3.5, angle, lift: 0.9 }, mailbox({ x: 6.75, z: -3.5, size: 0.66, turn: -0.5 })),
    leaning({ z: 3.85, angle, lift: 1.2 }, hydrant({ x: 6.95, z: 3.85, size: 0.72 })),
    leaning({ z: 4.55, angle, lift: 0.7 }, vine({ x: [0.6, 3.6], z: 4.55, height: 0.9 })),
    leaning(
      { z: 4.45, angle, lift: 2.6 },
      broadLeaves([
        { x: -4.6, z: 4.45, size: 1.3 },
        { x: -1.4, z: 4.45, size: 1.1 },
        { x: 5, z: 4.45, size: 1.05 },
      ]),
    ),
    leaning({ z: 5, angle, lift: 2 }, bushes(FRONT_BUSHES)),
    leaning({ z: 4.4, angle, lift: 5 }, trees(BIG_TREES)),
    leaning(
      { z: 0, angle: FACING, lift: 9 },
      storm({ edge: stormEdge, bottom: -13, top: 13, right: 19, recede: 3.3 }),
    ),
  ],
  light,
  shot: (name, context) => {
    if (name === 'lineup') return lineupShot(context);
    return name === 'battle' ? battleShot(GRID, context) : null;
  },
});

/** O mesmo jardim em três horas do dia, na ordem. */
export const DAY_GARDENS = [MORNING, AFTERNOON, SUNSET].map(gardenAt);
