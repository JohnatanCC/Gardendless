import { describe, expect, it, vi } from 'vitest';
import { Emitter } from './Emitter';
import { damp, keyframes, smoothstep, wrapAngle } from './math';
import { createRandom, seedFrom } from './random';
import { Scheduler } from './Scheduler';

describe('math', () => {
  it('keyframes passa pelos pontos e segura as pontas', () => {
    const times = [0, 1, 2];
    const values = [10, 20, 0];
    expect(keyframes(-5, times, values)).toBe(10);
    expect(keyframes(0.5, times, values)).toBe(15);
    expect(keyframes(1, times, values)).toBe(20);
    expect(keyframes(9, times, values)).toBe(0);
  });

  it('damp chega ao mesmo lugar com quadros grandes ou pequenos', () => {
    let small = 0;
    for (let i = 0; i < 60; i++) small = damp(small, 1, 5, 1 / 60);
    expect(small).toBeCloseTo(damp(0, 1, 5, 1), 6);
  });

  it('wrapAngle devolve o caminho mais curto', () => {
    expect(wrapAngle(Math.PI * 1.5)).toBeCloseTo(-Math.PI / 2);
  });

  it('smoothstep fica entre 0 e 1', () => {
    expect(smoothstep(-1, 0, 1)).toBe(0);
    expect(smoothstep(0.5, 0, 1)).toBe(0.5);
    expect(smoothstep(4, 0, 1)).toBe(1);
  });
});

describe('random', () => {
  it('repete a sequência com a mesma semente', () => {
    const a = createRandom(7);
    const b = createRandom(7);
    expect(Array.from({ length: 5 }, a.next)).toEqual(Array.from({ length: 5 }, b.next));
  });

  it('nunca sai do intervalo', () => {
    const random = createRandom(seedFrom('gramado'));
    for (let i = 0; i < 1000; i++) {
      const value = random.range(2, 3);
      expect(value).toBeGreaterThanOrEqual(2);
      expect(value).toBeLessThan(3);
    }
  });
});

describe('Scheduler', () => {
  it('só roda no tempo do jogo, e na ordem', () => {
    const scheduler = new Scheduler();
    const order: string[] = [];
    scheduler.after(0.2, () => order.push('segundo'));
    scheduler.after(0.1, () => order.push('primeiro'));
    scheduler.update(0.05);
    expect(order).toEqual([]);
    scheduler.update(0.5);
    expect(order).toEqual(['primeiro', 'segundo']);
  });
});

describe('Emitter', () => {
  it('avisa quem escuta e para quando pedem', () => {
    const emitter = new Emitter<{ grow: number }>();
    const listener = vi.fn();
    const stop = emitter.on('grow', listener);
    emitter.emit('grow', 1);
    stop();
    emitter.emit('grow', 2);
    expect(listener).toHaveBeenCalledExactlyOnceWith(1);
  });
});
