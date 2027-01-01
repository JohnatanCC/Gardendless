import { describe, expect, it } from 'vitest';
import { fitShow } from './fitShow';

const screen = { width: 1200, height: 900 };
const subject = { width: 4, height: 2 };

describe('enquadramento do almanaque', () => {
  it('com a tela toda livre e ocupada, não desloca a imagem', () => {
    const whole = { width: 4, height: 3 };
    const { shift } = fitShow({ screen, free: { x: 0, y: 0, ...screen }, subject: whole, fov: 30 });
    expect(shift).toEqual({ x: 0, y: 0 });
  });

  it('põe o personagem no meio da largura livre, com a sobra de altura por cima dele', () => {
    const free = { x: 0, y: 100, width: 800, height: 600 };
    const { shift } = fitShow({ screen, free, subject, fov: 30 });
    expect(shift.x).toBe(200);
    // ele ocupa 400 dos 600 pixels: o meio dele desce, sem sair do espaço
    expect(shift.y).toBeLessThan(50);
    expect(shift.y).toBeGreaterThanOrEqual(50 - 100);
  });

  it('o personagem cabe na largura e na altura livres', () => {
    for (const free of [
      { x: 0, y: 0, width: 300, height: 900 },
      { x: 0, y: 0, width: 1200, height: 200 },
    ]) {
      const { distance } = fitShow({ screen, free, subject, fov: 30 });
      const pixels = screen.height / (2 * distance * Math.tan(Math.PI / 12));
      expect(subject.width * pixels).toBeLessThanOrEqual(free.width + 1e-6);
      expect(subject.height * pixels).toBeLessThanOrEqual(free.height + 1e-6);
    }
  });
});
