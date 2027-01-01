import { beforeEach, describe, expect, it } from 'vitest';
import { PLANTS } from '@/content/plants';
import { ZOMBIES } from '@/content/zombies';
import { useAlmanac } from './almanacStore';

const state = () => useAlmanac.getState();
const visit = (page: 'plants' | 'zombies' | null) => state().turnTo(page);

describe('almanaque', () => {
  beforeEach(() => visit(null));

  it('as setas percorrem a parte aberta e dão a volta', () => {
    visit('plants');
    state().choose(PLANTS[0].id);
    state().step(-1);
    expect(state().plantId).toBe(PLANTS[PLANTS.length - 1].id);
    state().step(1);
    expect(state().plantId).toBe(PLANTS[0].id);
    visit('zombies');
    state().choose(ZOMBIES[0].id);
    state().step(1);
    expect(state().zombieId).toBe(ZOMBIES[1].id);
    expect(state().plantId).toBe(PLANTS[0].id);
  });

  it('o recado do treino some quando se escolhe outro zumbi', () => {
    visit('zombies');
    state().report('blocked');
    expect(state().training).toBe('blocked');
    state().step(1);
    expect(state().training).toBeNull();
  });
});
