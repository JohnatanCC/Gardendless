import { MeshBasicMaterial, PerspectiveCamera, Vector3, type InstancedBufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { SunDrop } from '@/domain/battle/types';
import { SunField } from './SunField';

const grid = { cols: 9, rows: 5, tile: 1 };
const sun = (id: string, from: SunDrop['from'] = 'plant', col = 4): SunDrop => ({
  id,
  amount: 25,
  cell: { col, row: 2 },
  from,
});
const camera = new PerspectiveCamera(40, 1.5, 0.1, 100);
camera.position.set(0, 6, 10);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();

function field() {
  const suns = new SunField(grid, new MeshBasicMaterial());
  const drawn = () =>
    suns.object.visible ? (suns.object.geometry as InstancedBufferGeometry).instanceCount : 0;
  const run = (drops: SunDrop[], seconds: number) => {
    for (let t = 0; t < seconds; t += 0.05) suns.update({ dt: 0.05, time: t }, drops);
  };
  return { suns, drawn, run };
}

describe('sóis no gramado', () => {
  it('desenha todos de uma vez, numa malha só', () => {
    const { drawn, run } = field();
    run([sun('a'), sun('b'), sun('c')], 0.1);
    expect(drawn()).toBe(3);
    run([], 0.1);
    expect(drawn()).toBe(0);
  });

  it('o do céu desce devagar até o gramado', () => {
    const { suns, run } = field();
    const drops = [sun('a', 'sky')];
    run(drops, 0.1);
    expect(suns.spot('a')!.y).toBeGreaterThan(4);
    run(drops, 4);
    expect(suns.spot('a')!.y).toBeLessThan(0.5);
  });

  it('o recolhido voa até o contador e só então some', () => {
    const { suns, drawn, run } = field();
    run([sun('a')], 1);
    suns.collect('a', { x: -0.9, y: 0.8 }, camera);
    run([], 0.4);
    expect(drawn()).toBe(1);
    const at = suns.flying[0].clone().project(camera);
    const start = new Vector3(0, 0.25, 0.45).project(camera);
    expect(at.x).toBeLessThan(start.x - 0.3);
    expect(at.y).toBeGreaterThan(start.y + 0.3);
    run([], 0.3);
    expect(drawn()).toBe(0);
  });
});
