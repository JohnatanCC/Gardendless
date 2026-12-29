import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlantTrait } from '@/domain/types';
import { InteractionSystem, type InteractionDefinition } from './InteractionSystem';

const plant = (id: string, trait: PlantTrait, col: number, row = 2) => ({
  id,
  cell: { col, row },
  isIdle: true,
  species: { traits: [trait] },
});
type FakePlant = ReturnType<typeof plant>;

const run = { update: vi.fn(() => true), stop: vi.fn() };
const poke: InteractionDefinition<FakePlant> = {
  id: 'poke',
  initiator: 'pea',
  partner: 'catapult',
  rest: [8, 13],
  begin: vi.fn(() => run),
};

describe('interações entre vizinhas', () => {
  let system: InteractionSystem<FakePlant>;
  const pass = (seconds: number, plants: FakePlant[]) => {
    for (let t = 0; t < seconds; t += 0.1) system.update(0.1, plants);
  };

  beforeEach(() => {
    vi.clearAllMocks();
    run.update.mockReturnValue(true);
    system = new InteractionSystem([poke]);
  });

  it('começa depois de um tempinho lado a lado', () => {
    const plants = [plant('p', 'pea', 2), plant('c', 'catapult', 3)];
    pass(1, plants);
    expect(poke.begin).not.toHaveBeenCalled();
    pass(1.5, plants);
    expect(poke.begin).toHaveBeenCalledExactlyOnceWith(plants[0], plants[1]);
  });

  it('não acontece de longe, na diagonal ou entre famílias que não combinam', () => {
    pass(20, [plant('p', 'pea', 0), plant('c', 'catapult', 3)]);
    pass(20, [plant('p', 'pea', 2, 1), plant('c', 'catapult', 3, 2)]);
    pass(20, [plant('p', 'pea', 2), plant('q', 'pea', 3)]);
    expect(poke.begin).not.toHaveBeenCalled();
  });

  it('para na hora se uma das duas for fazer outra coisa', () => {
    const plants = [plant('p', 'pea', 2), plant('c', 'catapult', 3)];
    pass(2.5, plants);
    plants[1].isIdle = false;
    system.update(0.1, plants);
    expect(run.stop).toHaveBeenCalledOnce();
    plants[1].isIdle = true;
    pass(3, plants);
    expect(poke.begin).toHaveBeenCalledOnce();
    pass(2, plants);
    expect(poke.begin).toHaveBeenCalledTimes(2);
  });

  it('descansa depois de terminar', () => {
    const plants = [plant('p', 'pea', 2), plant('c', 'catapult', 3)];
    pass(2.5, plants);
    run.update.mockReturnValue(false);
    system.update(0.1, plants);
    expect(run.stop).toHaveBeenCalledOnce();
    run.update.mockReturnValue(true);
    pass(7, plants);
    expect(poke.begin).toHaveBeenCalledOnce();
    pass(7, plants);
    expect(poke.begin).toHaveBeenCalledTimes(2);
  });

  it('cada planta vive uma cena por vez', () => {
    const plants = [plant('a', 'pea', 2), plant('b', 'pea', 4), plant('c', 'catapult', 3)];
    pass(6, plants);
    expect(poke.begin).toHaveBeenCalledOnce();
  });
});
