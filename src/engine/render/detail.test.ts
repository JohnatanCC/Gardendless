import { BufferGeometry, Float32BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import { onlyDetail, setDetail } from './detail';

const geometry = (levels?: [number, number][]) => {
  const result = new BufferGeometry();
  result.setAttribute('position', new Float32BufferAttribute(new Float32Array(12), 3));
  result.setIndex([0, 1, 2, 0, 2, 3, 0, 1, 3]);
  if (levels) result.userData.levels = levels;
  return result;
};

describe('níveis de detalhe', () => {
  it('mostra só o trecho do nível escolhido', () => {
    const model = geometry([
      [0, 6],
      [6, 3],
    ]);
    setDetail(model, 'far');
    expect(model.drawRange).toEqual({ start: 6, count: 3 });
  });

  it('usa o modelo inteiro quando ele não tem níveis', () => {
    const model = geometry();
    setDetail(model, 'shadow');
    expect(model.drawRange).toEqual({ start: 0, count: Infinity });
    expect(onlyDetail(model, 'far').index!.count).toBe(9);
  });

  it('copia um nível sem mudar o original', () => {
    const model = geometry([
      [0, 6],
      [6, 3],
    ]);
    expect([...onlyDetail(model, 'far').index!.array]).toEqual([0, 1, 3]);
    expect(model.index!.count).toBe(9);
  });
});
