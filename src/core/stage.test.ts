import { expect, it } from 'vitest';
import { fitStage } from './stage';

it.each([
  ['computador comum', 1920, 950],
  ['celular deitado', 932, 430],
  ['celular em pé', 375, 812],
])('em %s o jogo ocupa a janela inteira', (_name, width, height) => {
  expect(fitStage({ width, height })).toEqual({ left: 0, width, height });
});

it.each([
  ['21:9', 3440, 1300],
  ['32:9', 5120, 1440],
])('em tela %s o jogo fica no meio, com o formato de uma tela comum', (_name, width, height) => {
  const fit = fitStage({ width, height });
  expect(fit.width / height).toBeCloseTo(16 / 9, 2);
  expect(Math.abs(width - fit.width - 2 * fit.left)).toBeLessThanOrEqual(1);
});
