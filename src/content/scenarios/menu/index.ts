import { butterflies } from '@/engine/scenery/butterflies';
import {
  crypt,
  deadTrees,
  fireflies,
  ironFence,
  mist,
  nightSky,
  pumpkins,
} from '@/engine/scenery/cemetery';
import { cottage } from '@/engine/scenery/cottage';
import { bushes, trees } from '@/engine/scenery/foliage';
import { checkeredLawn, grassy, ground } from '@/engine/scenery/lawn';
import { clouds, hills, sky } from '@/engine/scenery/sky';
import { fence } from '@/engine/scenery/structures';
import type { ScenarioDefinition } from '../types';

const STAGE = {
  // o quadriculado cobre tudo o que aparece do chão
  grid: { cols: 19, rows: 9, tile: 1.3 },
  water: [],
  // a câmera do menu se ajusta à tela (ver `MenuStage`)
  shot: () => null,
};

/** A entrada do jogo, de dia. A árvore da placa e a lápide dos botões são de `GardenGate`. */
const gate: ScenarioDefinition = {
  ...STAGE,
  id: 'menu',
  name: 'Entrada',
  // as três do meio aparecem também na tela em pé
  starters: [
    { speciesId: 'girassol', cell: { col: 8, row: 5 } },
    { speciesId: 'dispara-ervilha', cell: { col: 9, row: 5 } },
    { speciesId: 'noz', cell: { col: 10, row: 5 } },
    { speciesId: 'carnivora', cell: { col: 7, row: 4 } },
    { speciesId: 'cacto', cell: { col: 6, row: 5 } },
  ],
  scenery: [
    sky,
    clouds({ count: 8 }),
    hills([
      { x: -22, z: -46, radius: 24, height: 9, color: '#8ccfa0', depth: 0.5 },
      { x: 17, z: -42, radius: 26, height: 8, color: '#7cc487', depth: 0.5 },
      { x: -4, z: -34, radius: 20, height: 5, color: '#67b565', depth: 0.4 },
    ]),
    trees([
      { x: -9.5, z: -10.5, size: 1.2, shape: 'round', colors: ['#2f8f4a', '#9ad650'] },
      { x: 7.2, z: -12, size: 1.3, shape: 'tall', colors: ['#2a8450', '#8fce55'] },
      { x: 11, z: -10, size: 1.15, shape: 'round', colors: ['#338f45', '#a5dc58'] },
    ]),
    cottage({ x: -0.2, z: -8.4, size: 1.08, turn: 0.12 }),
    fence({ z: -4.4, halfWidth: 15 }),
    bushes([
      { x: -6.6, z: -3.4, size: 1, colors: ['#2c8a48', '#8fd152'], flowers: '#ff8fb6' },
      { x: 5.6, z: -3.2, size: 1.05, colors: ['#2c8a48', '#9ad650'], flowers: '#ffd24d' },
      { x: 0.9, z: -3.3, size: 0.7, colors: ['#338f45', '#a5dc58'], flowers: '#ffffff' },
    ]),
    ground('#7cc04c'),
    checkeredLawn,
    grassy({ tufts: 30000 }),
    butterflies([
      { color: '#ffd24d', home: [-1.8, 2, -0.5] },
      { color: '#ff8fb6', home: [0.9, 1.9, -0.8] },
    ]),
  ],
  light: {
    sun: { position: [-6, 9.5, 6.5], color: '#fff1cf', intensity: 2.15 },
    ambient: { sky: '#f3fbff', ground: '#9fc07a', intensity: 1.75 },
  },
};

/** O cemitério das fases, à noite. As lápides e os degraus são de `LevelYard`. */
const yard: ScenarioDefinition = {
  ...STAGE,
  id: 'cemiterio-das-fases',
  name: 'Cemitério das fases',
  starters: [],
  scenery: [
    nightSky,
    hills([
      { x: -20, z: -46, radius: 24, height: 8, color: '#3b3566', light: '#554c86', depth: 0.5 },
      { x: 18, z: -42, radius: 26, height: 7, color: '#332e5c', light: '#4b4379', depth: 0.5 },
    ]),
    crypt({ x: 4.6, z: -11, size: 1.25 }),
    ironFence({ z: -7.4, halfWidth: 15 }),
    deadTrees([
      { x: -5.2, z: -6.4, size: 1.7, lean: 0.9 },
      { x: 6.6, z: 0.2, size: 1.25, lean: -0.8 },
    ]),
    ground('#4d5a74'),
    pumpkins([
      { x: -4.3, z: 0.5, size: 0.9, turn: 0.35 },
      { x: 4.3, z: 0.5, size: 0.75, turn: -0.4 },
    ]),
    fireflies({ color: '#c8ff7a', count: 16 }),
    mist([{ z: 1.3, height: 0.5, strength: 0.3 }]),
  ],
  light: {
    sun: { position: [-5, 8, 6], color: '#dfe4ff', intensity: 1.75 },
    ambient: { sky: '#c3c6ff', ground: '#6a5a8c', intensity: 1.5 },
  },
};

/** Os lugares do menu. Ficam fora de `SCENARIOS`: neles não se planta. */
export const MENU_SCENARIOS = { menu: gate, levels: yard };
