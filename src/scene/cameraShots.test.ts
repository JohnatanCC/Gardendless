import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '@/content/scenarios';
import type { CameraShot } from '@/content/scenarios/types';
import { cellCenter } from '@/domain/grid';
import type { Cell, PlacedPlant } from '@/domain/types';
import { getShot } from './cameraShots';

const scenario = SCENARIOS[0];
const plant = (speciesId: string, cell: Cell): PlacedPlant => ({
  id: `${speciesId}-${cell.col}-${cell.row}`,
  speciesId,
  cell,
  landCell: cell,
});
const pool = { x: 4.55, z: 0 };
const input = (plants: PlacedPlant[], tall = false) => ({
  scenario,
  plants,
  selected: plants[0],
  poolCenter: new Vector3(pool.x, 0, pool.z),
  tall,
  screen: tall ? { width: 390, height: 844 } : { width: 1280, height: 800 },
});

/** Quanto a linha de visão até `point` passa acima do quadrado `cell`. Negativo: passa por dentro da planta. */
function clearance({ position }: CameraShot, point: Vector3, cell: Cell, height = 1.25) {
  const eye = new Vector3(...position);
  const { z } = cellCenter(scenario.grid, cell);
  const k = (z - point.z) / (eye.z - point.z);
  return point.y + (eye.y - point.y) * k - height;
}

describe('câmeras do jardim', () => {
  const chosen = { col: 3, row: 2 };
  const ahead = { col: 3, row: 3 };

  it.each([false, true])('de perto, ninguém na frente tampa a escolhida (em pé: %s)', (tall) => {
    const plants = [plant('emaranhalga-lancadora', chosen), plant('dispara-ervilha', ahead)];
    const shot = getShot('close', input(plants, tall))!;
    const { x, z } = cellCenter(scenario.grid, chosen);
    expect(clearance(shot, new Vector3(x, 0.75, z), ahead)).toBeGreaterThan(0);
  });

  it('sem ninguém na frente, a câmera continua baixa, na altura do rosto', () => {
    const plants = [plant('girassol', chosen), plant('noz', { col: 3, row: 1 })];
    expect(getShot('close', input(plants))!.position[1]).toBeLessThan(2.2);
  });

  it.each([false, true])(
    'a piscina aparece por cima de quem está na frente (em pé: %s)',
    (tall) => {
      const front = { col: 7, row: 3 };
      const shot = getShot('pool', input([plant('cacto', front)], tall))!;
      expect(clearance(shot, new Vector3(pool.x, 0, pool.z), front)).toBeGreaterThan(-0.15);
    },
  );
});
