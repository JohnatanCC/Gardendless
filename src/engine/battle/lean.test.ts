import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BATTLE_LEAN, NO_LEAN } from './lean';

describe('inclinação da batalha', () => {
  it('desfazer devolve o ponto original', () => {
    const point = BATTLE_LEAN.undo(BATTLE_LEAN.apply(new Vector3(1, 0.8, -2)));
    expect(point.toArray()).toEqual([1, expect.closeTo(0.8), expect.closeTo(-2)]);
  });

  it('não muda nada no jardim', () => {
    expect(NO_LEAN.apply(new Vector3(1, 0.8, -2)).toArray()).toEqual([1, 0.8, -2]);
  });
});
