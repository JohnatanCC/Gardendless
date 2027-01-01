import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { GroundShadows } from './GroundShadows';

const nowhere = () => false;

describe('sombras no chão', () => {
  it('põe um círculo do tamanho pedido embaixo de quem está em cena', () => {
    const shadows = new GroundShadows(nowhere);
    shadows.cast(2, -1, 0.4);
    const matrix = new Matrix4();
    shadows.object.getMatrixAt(0, matrix);
    const position = new Vector3().setFromMatrixPosition(matrix);
    expect(shadows.object.count).toBe(1);
    expect([position.x, position.z]).toEqual([2, -1]);
    expect(new Vector3().setFromMatrixScale(matrix).x).toBeCloseTo(0.4);
  });

  it('recomeça vazia a cada quadro, então quem saiu não deixa sombra', () => {
    const shadows = new GroundShadows(nowhere);
    shadows.cast(0, 0, 0.4);
    shadows.clear();
    expect(shadows.object.count).toBe(0);
  });

  it('não desenha sombra em cima da água', () => {
    const shadows = new GroundShadows((x) => x > 0);
    shadows.cast(1, 0, 0.4);
    shadows.cast(-1, 0, 0.4);
    expect(shadows.object.count).toBe(1);
  });

  it('com sombras demais, deixa as últimas de fora', () => {
    const shadows = new GroundShadows(nowhere, { capacity: 2 });
    for (let i = 0; i < 5; i++) shadows.cast(i, 0, 0.4);
    expect(shadows.object.count).toBe(2);
  });
});
