import { describe, expect, it } from 'vitest';
import { traceOutline } from './outline';

const cells = (...pairs: [number, number][]) => pairs.map(([col, row]) => ({ col, row }));

describe('contorno da piscina', () => {
  it('um quadrado tem quatro lados', () => {
    const loops = traceOutline(cells([2, 2]));
    expect(loops).toHaveLength(1);
    expect(loops[0]).toHaveLength(4);
  });

  it('quadrados vizinhos viram uma piscina só, sem emenda no meio', () => {
    const loops = traceOutline(cells([7, 2], [8, 2]));
    expect(loops).toHaveLength(1);
    expect(loops[0]).toHaveLength(4);
  });

  it('uma curva em L tem seis lados', () => {
    expect(traceOutline(cells([0, 0], [1, 0], [1, 1]))[0]).toHaveLength(6);
  });

  it('quadrados separados ou na diagonal são piscinas diferentes', () => {
    expect(traceOutline(cells([0, 0], [4, 4]))).toHaveLength(2);
    expect(traceOutline(cells([0, 0], [1, 1]))).toHaveLength(2);
  });

  it('um anel tem a borda de fora e a ilha de dentro', () => {
    const ring = cells([0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]);
    expect(traceOutline(ring)).toHaveLength(2);
  });

  it('sem água não há contorno', () => {
    expect(traceOutline([])).toEqual([]);
  });
});
