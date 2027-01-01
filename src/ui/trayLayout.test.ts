import { describe, expect, it } from 'vitest';
import { trayLayout } from './trayLayout';

/** Tamanho de um cartão com o espaço, e a borda da tábua, em pixels. */
const CARD = { width: 119, height: 127, border: 28 };

describe('estante de plantas', () => {
  it.each([
    [844, 390],
    [740, 360],
    [667, 375],
    [932, 430],
    [1280, 620],
    [1207, 910],
  ])('em %i x %i, cabe entre os botões de cima e os de baixo', (width, height) => {
    const { lane, fit } = trayLayout({ width, height }, 11);
    expect((lane * CARD.height + CARD.border) * fit).toBeLessThanOrEqual(height - 136);
    // sobra jardim, e o dedo ainda acerta o cartão
    expect((Math.ceil(11 / lane) * CARD.width + CARD.border) * fit).toBeLessThan(width * 0.36);
    expect(CARD.width * fit).toBeGreaterThan(44);
  });

  it.each([360, 390, 430, 600])('em pé, com %i de largura, a fileira cabe na tela', (width) => {
    const { lane, fit } = trayLayout({ width, height: 844 }, 11);
    expect((lane * CARD.width + CARD.border) * fit).toBeLessThanOrEqual(width - 24);
  });
});
