import { describe, expect, it } from 'vitest';
import { lineup, lineupSpots } from './lineup';

const wave = (...zombies: string[]) => ({ at: 1, zombies });
const many = (id: string, count: number) => Array.from({ length: count }, () => id);
const shown = (counts: Record<string, number>) => {
  const ids = lineup(Object.entries(counts).map(([id, count]) => wave(...many(id, count))));
  return (id: string) => ids.filter((each) => each === id).length;
};

describe('zumbis à mostra antes da fase', () => {
  it('todo tipo que vem na fase aparece, mesmo que venha uma vez só', () => {
    const times = shown({ comum: 30, raro: 1 });
    expect(times('raro')).toBe(1);
  });

  it('quanto mais ele vem, mais ele se repete, até um limite', () => {
    const times = shown({ um: 2, dois: 7, tres: 13, muitos: 200 });
    expect(times('um')).toBeLessThan(times('dois'));
    expect(times('dois')).toBeLessThan(times('tres'));
    expect(times('muitos')).toBe(5);
  });

  it('soma o mesmo tipo de ondas diferentes', () => {
    expect(lineup([wave(...many('a', 4)), wave(...many('a', 4))])).toHaveLength(2);
  });

  it('mistura os tipos em vez de juntar os iguais', () => {
    expect(lineup([wave(...many('a', 12), ...many('b', 7))])).toEqual(['a', 'b', 'a', 'b', 'a']);
  });

  it.each([1, 3, 6, 9, 12, 16, 18])('com %i zumbis, ninguém fica em cima do outro', (count) => {
    const spots = lineupSpots(count);
    expect(spots).toHaveLength(count);
    for (const { across, down } of spots) {
      expect(Math.min(across, down)).toBeGreaterThanOrEqual(0);
      expect(Math.max(across, down)).toBeLessThanOrEqual(1);
    }
    for (const [i, a] of spots.entries()) {
      for (const b of spots.slice(i + 1)) {
        expect(Math.hypot((a.across - b.across) * 2.9, (a.down - b.down) * 5.4)).toBeGreaterThan(
          0.7,
        );
      }
    }
  });
});
