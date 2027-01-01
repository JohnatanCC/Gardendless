import { describe, expect, it } from 'vitest';
import { Quake } from './Quake';

const size = (quake: Quake) => Math.hypot(quake.offset.x, quake.offset.y);

/** O maior tremor nos próximos `seconds`. */
function strongest(quake: Quake, seconds: number) {
  let most = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    quake.update(1 / 60);
    most = Math.max(most, size(quake));
  }
  return most;
}

describe('tremor da tela', () => {
  it('fica parado até alguém bater, treme e para', () => {
    const quake = new Quake();
    expect(strongest(quake, 0.5)).toBe(0);
    quake.kick(0.1);
    expect(strongest(quake, 0.2)).toBeGreaterThan(0.03);
    strongest(quake, 1);
    expect(size(quake)).toBe(0);
  });

  it('dois golpes juntos não somam: vale o mais forte', () => {
    const quake = new Quake();
    for (let i = 0; i < 5; i++) quake.kick(0.1);
    expect(strongest(quake, 0.3)).toBeLessThanOrEqual(0.15);
  });

  it('não treme para quem pede menos movimento', () => {
    const quake = new Quake({ calm: true });
    quake.kick(0.1);
    expect(strongest(quake, 0.3)).toBe(0);
  });
});
