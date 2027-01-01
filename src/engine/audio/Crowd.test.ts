import { describe, expect, it } from 'vitest';
import { Crowd } from './Crowd';

describe('muitos sons iguais ao mesmo tempo', () => {
  it('sozinho, toca inteiro', () => {
    expect(new Crowd().admit('bite', 0, 0.3)).toBe(1);
  });

  it('dois no mesmo instante viram um só', () => {
    const crowd = new Crowd();
    crowd.admit('bite', 1, 0.3);
    expect(crowd.admit('bite', 1.01, 0.3)).toBe(0);
    expect(crowd.admit('shoot', 1.01, 0.3)).toBe(1);
  });

  it('cada cópia que se junta entra mais baixa, até não caber mais', () => {
    const crowd = new Crowd();
    const gains = Array.from({ length: 8 }, (_, i) => crowd.admit('bite', i * 0.1, 5));
    const audible = gains.filter(Boolean);
    expect(audible).toEqual([...audible].sort((a, b) => b - a));
    expect(audible.length).toBeGreaterThan(2);
    expect(gains.at(-1)).toBe(0);
  });

  it('quando as outras acabam, volta a tocar inteiro', () => {
    const crowd = new Crowd();
    for (let i = 0; i < 8; i++) crowd.admit('bite', i * 0.1, 0.5);
    expect(crowd.admit('bite', 3, 0.5)).toBe(1);
  });
});
