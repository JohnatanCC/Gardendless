import { butterflies } from '@/engine/scenery/butterflies';
import {
  crypt,
  deadTrees,
  dryGrass,
  fireflies,
  graveMound,
  ironFence,
  mist,
  nightSky,
  peekingEyes,
  pumpkins,
  tombstones,
} from '@/engine/scenery/cemetery';
import { cottage } from '@/engine/scenery/cottage';
import { flowerBed } from '@/engine/scenery/flowers';
import { bushes, trees } from '@/engine/scenery/foliage';
import { checkeredLawn, grass, ground, stoneBorder } from '@/engine/scenery/lawn';
import { clouds, hills, sky } from '@/engine/scenery/sky';
import { fence } from '@/engine/scenery/structures';
import type { ScenarioDefinition } from '../types';

/** O palco tem dois quadrados: a planta fica no da esquerda, e o zumbi, no meio. */
const STAGE = {
  grid: { cols: 2, rows: 1, tile: 1.3 },
  water: [],
  starters: [],
  // a câmera do almanaque se ajusta ao personagem e à tela (ver `AlmanacCamera`)
  shot: () => null,
};

/** As páginas das plantas: o jardim de dia, com a casa atrás. */
const garden: ScenarioDefinition = {
  ...STAGE,
  id: 'almanaque-jardim',
  name: 'Jardim do almanaque',
  scenery: [
    sky,
    clouds({ count: 7 }),
    hills([
      { x: -22, z: -46, radius: 24, height: 9, color: '#8ccfa0', depth: 0.5 },
      { x: 17, z: -42, radius: 26, height: 8, color: '#7cc487', depth: 0.5 },
      { x: -4, z: -34, radius: 20, height: 5, color: '#67b565', depth: 0.4 },
    ]),
    trees([
      { x: -6.9, z: -10.5, size: 1.15, shape: 'round', colors: ['#2f8f4a', '#9ad650'] },
      { x: 4.2, z: -12.5, size: 1.3, shape: 'tall', colors: ['#2a8450', '#8fce55'] },
      { x: 7.9, z: -10, size: 1.1, shape: 'round', colors: ['#338f45', '#a5dc58'] },
      { x: -10.5, z: -13, size: 1.35, shape: 'tall', colors: ['#2a8450', '#86c94f'] },
    ]),
    cottage({ x: -0.9, z: -9.6, size: 1.12 }),
    fence({ z: -4.12, halfWidth: 12 }),
    bushes([
      { x: -5.1, z: -3.4, size: 1, colors: ['#2c8a48', '#8fd152'], flowers: '#ff8fb6' },
      { x: 4.8, z: -3.2, size: 1.05, colors: ['#2c8a48', '#9ad650'], flowers: '#ffd24d' },
      { x: -4.1, z: -1.6, size: 0.68, colors: ['#338f45', '#a5dc58'], flowers: '#ffffff' },
    ]),
    ground('#7cc04c'),
    checkeredLawn,
    stoneBorder,
    grass,
    flowerBed({ z: -3.78, halfWidth: 5.4 }),
    butterflies([
      { color: '#ffd24d', home: [-2.3, 1.5, -1.5] },
      { color: '#ff8fb6', home: [1.7, 1.8, -2] },
      { color: '#ffffff', home: [0.2, 2.1, -2.6] },
    ]),
  ],
  light: {
    sun: { position: [-6, 9.5, 6.5], color: '#fff1cf', intensity: 2.15 },
    ambient: { sky: '#f3fbff', ground: '#9fc07a', intensity: 1.75 },
  },
};

/** As páginas dos zumbis: o cemitério à noite, com o mausoléu no lugar da casa. */
const cemetery: ScenarioDefinition = {
  ...STAGE,
  id: 'almanaque-cemiterio',
  name: 'Cemitério do almanaque',
  scenery: [
    nightSky,
    hills([
      { x: -20, z: -46, radius: 24, height: 8, color: '#3b3566', light: '#554c86', depth: 0.5 },
      { x: 18, z: -42, radius: 26, height: 7, color: '#332e5c', light: '#4b4379', depth: 0.5 },
      { x: 2, z: -33, radius: 22, height: 4, color: '#2b284f', light: '#3f3a69', depth: 0.4 },
    ]),
    peekingEyes([
      [-4.6, 0.8, -6.6],
      [4.9, 1.1, -7],
      [-6.6, 1.5, -7.4],
      [2.9, 0.7, -6.4],
    ]),
    crypt({ x: 1.3, z: -10.5, size: 0.95 }),
    ironFence({ z: -5, halfWidth: 12 }),
    deadTrees([
      { x: -3.9, z: -4, size: 1.12, lean: 0.9 },
      { x: 5, z: -4.9, size: 1.25, lean: -0.8 },
      { x: -8.5, z: -6.5, size: 1.4, lean: 0.4 },
    ]),
    ground('#4d5a74'),
    graveMound,
    dryGrass,
    tombstones([
      { x: -1.35, z: -1.5, size: 1.05, shape: 'round', turn: 0.12, tilt: 0.04, text: 'R.I.P.' },
      { x: 1.15, z: -1.9, size: 1, shape: 'cross', turn: -0.15, tilt: 0.07 },
      { x: 2.25, z: -1.3, size: 0.9, shape: 'broken', turn: -0.2, tilt: -0.05, text: 'Ops' },
      { x: -2.75, z: -0.7, size: 0.9, shape: 'round', turn: 0.35, tilt: -0.08, text: 'Volto\njá' },
      { x: 3.1, z: -0.5, size: 0.95, shape: 'round', turn: -0.35, tilt: 0.07, text: 'Mais\n5 min' },
      { x: -2.3, z: -3.4, size: 0.95, shape: 'broken', turn: 0.1, tilt: 0.05 },
      { x: 0.2, z: -3.5, size: 0.95, shape: 'round', turn: -0.1, tilt: -0.08 },
      { x: -5, z: -2.3, size: 1, shape: 'round', turn: 0.3, tilt: 0.1 },
      { x: 5, z: -2.5, size: 1, shape: 'cross', turn: -0.3, tilt: 0.06 },
    ]),
    pumpkins([
      { x: -1.75, z: 0.55, size: 0.85, turn: 0.35 },
      { x: 1.8, z: 0.65, size: 0.66, turn: -0.4 },
    ]),
    fireflies({ color: '#c8ff7a', count: 14 }),
    mist([
      { z: -3.9, height: 1.5, strength: 0.5 },
      { z: -2.2, height: 1, strength: 0.34 },
      { z: 1.5, height: 0.5, strength: 0.3 },
    ]),
  ],
  light: {
    sun: { position: [-5, 8, 6], color: '#dfe4ff', intensity: 1.75 },
    ambient: { sky: '#c3c6ff', ground: '#6a5a8c', intensity: 1.5 },
  },
};

/** O fundo de cada parte do almanaque. Ficam fora de `SCENARIOS`: neles não se planta. */
export const ALMANAC_SCENARIOS = { plants: garden, zombies: cemetery };
