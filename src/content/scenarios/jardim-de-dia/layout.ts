import type { Random } from '@/core/random';
import type { Bush, Tree } from '@/engine/scenery/foliage';
import type { Hill } from '@/engine/scenery/sky';

/** Morros baixos atrás da cerca: verdes do lado da casa, roxos do lado da névoa. */
export const HILLS: Hill[] = [
  { x: -14, z: -21, radius: 9, height: 4.2, color: '#7cc7a4', depth: 0.3 },
  { x: -3, z: -22, radius: 8, height: 3.5, color: '#8bcfb4', depth: 0.3 },
  { x: 6, z: -21, radius: 7, height: 3.7, color: '#8f8fce', depth: 0.3 },
  { x: 15, z: -20, radius: 8, height: 4.4, color: '#7463b6', depth: 0.3 },
];

/** Cerca viva atrás das tábuas, que escurece na direção da névoa. */
export const HEDGE = (random: Random): Bush[] => {
  const row: Bush[] = [];
  for (let x = -21; x < 16; x += 1.5) {
    const isNight = x > 4;
    row.push({
      x: x + random.range(-0.2, 0.2),
      z: -6.6,
      size: random.range(1.15, 1.5),
      colors: isNight ? ['#3c5a86', '#6b8fae'] : ['#2f9156', random.pick(['#86cd5a', '#9ad564'])],
    });
  }
  return row;
};

/** Mato escuro na frente da cerca. Em telas altas ele desce até embaixo. */
export const FRONT_BUSHES = (random: Random): Bush[] => {
  const list: Bush[] = [];
  for (const [row, z] of [6.35, 8.2, 10.1].entries()) {
    for (let x = -19 + (row % 2); x < 19; x += 2) {
      list.push({
        x: x + random.range(-0.3, 0.3),
        z: z + random.range(-0.2, 0.2),
        size: random.range(1.15, 1.5),
        colors: x > 3 ? ['#1c2f50', '#2f5470'] : ['#14503f', '#2b7a55'],
      });
    }
  }
  return list;
};

export const BIG_TREES: Tree[] = [
  { shape: 'round', x: -11.2, z: 4.4, size: 0.95, colors: ['#24804a', '#7cc857'] },
  { shape: 'round', x: -15.4, z: 2.6, size: 1.15, colors: ['#2c8a57', '#8ace60'] },
];

/** A névoa fica fora do gramado, com folga para ver o zumbi inteiro, e avança por cima no céu. */
export const stormEdge = (y: number) => {
  const wave = Math.sin(y * 1.15) * 0.28 + Math.sin(y * 2.3 + 1) * 0.14;
  return 6.6 + wave - Math.max(0, y - 5) * 0.75;
};
