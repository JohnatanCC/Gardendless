import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { gridDepth, gridWidth } from '@/domain/grid';
import { BATTLE_LEAN } from '@/engine/battle/lean';
import { LEVELS } from '../levels';
import { getScenario } from '.';
import { LINEUP } from '@/engine/battle/ZombieLineup';
import { chooserSpace } from './battleShot';

const SCREENS = [
  [1920, 1080],
  [1504, 843],
  [2000, 720],
  [3440, 1440],
  [1024, 768],
  [812, 375],
  [667, 375],
  [932, 430],
  [768, 1024],
  [375, 812],
] as const;
const scenarios = [...new Set(LEVELS.map(({ scenarioId }) => scenarioId))].map(getScenario);

describe.each(scenarios)('câmera da batalha em "$name"', ({ grid, shot }) => {
  it.each(SCREENS)('mostra o gramado inteiro em %i x %i', (width, height) => {
    const tall = width / height < 0.85;
    const view = shot('battle', {
      tall,
      focusX: 0,
      poolCenter: null,
      screen: { width, height },
    })!;
    const camera = new PerspectiveCamera(view.fov, width / height, 0.1, 140);
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    camera.updateMatrixWorld();
    const pixel = (x: number, y: number, z: number) => {
      const point = new Vector3(x, y, z);
      if (y) BATTLE_LEAN.apply(point);
      point.project(camera);
      return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
    };

    const x = gridWidth(grid) / 2;
    const z = gridDepth(grid) / 2;
    // no celular deitado, o andamento da fase sobe para o lado das cartas
    const short = height <= 500;
    for (const side of [-x, x]) {
      const front = pixel(side, 0, z);
      const back = pixel(side, 1, -z + grid.tile / 2);
      expect(Math.min(front.x, back.x)).toBeGreaterThan(0);
      expect(Math.max(front.x, back.x)).toBeLessThan(width);
      // abaixo das cartas e acima do andamento da fase
      expect(back.y).toBeGreaterThan(short ? 82 : 100);
      expect(front.y).toBeLessThan(height - (short ? 4 : 60));
    }
    // cada quadrado precisa ser grande o bastante para o dedo
    if (short) expect(pixel(x, 0, z).x - pixel(-x, 0, z).x).toBeGreaterThan(grid.cols * 40);
    // o zumbi aparece antes de pisar no gramado
    expect(pixel(x + grid.tile, 0, 0).x).toBeLessThan(width);
  });

  it.each(SCREENS)('na escolha, mostra os zumbis fora do painel em %i x %i', (width, height) => {
    const tall = width / height < 0.85;
    const screen = { width, height };
    const view = shot('lineup', { tall, focusX: 0, poolCenter: null, screen })!;
    const camera = new PerspectiveCamera(view.fov, width / height, 0.1, 140);
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    camera.updateMatrixWorld();
    const panel = chooserSpace({ tall, screen });
    for (const x of LINEUP.x) {
      for (const z of LINEUP.z) {
        for (const y of [0.01, 1.2]) {
          const point = BATTLE_LEAN.apply(new Vector3(x, y, z)).project(camera);
          const pixel = { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
          expect(pixel.x).toBeGreaterThan(panel.left);
          expect(pixel.x).toBeLessThan(width);
          expect(pixel.y).toBeGreaterThan(0);
          expect(pixel.y).toBeLessThan(height - panel.bottom);
        }
      }
    }
  });
});
