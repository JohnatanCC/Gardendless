import type { Random } from '@/core/random';
import type { Bush, Tree } from '@/engine/scenery/foliage';
import type { Hill } from '@/engine/scenery/sky';

const hill = (
  x: number,
  z: number,
  radius: number,
  height: number,
  color: string,
  depth: number,
): Hill => ({ x, z, radius, height, color, depth });

export const HILLS: Hill[] = [
  // ao longe
  hill(-34, -54, 27, 14.5, '#a5dccb', 0.5),
  hill(6, -58, 33, 11.5, '#abe0cd', 0.4),
  hill(42, -53, 26, 15.5, '#a0d9c6', 0.5),
  // no meio
  hill(-22, -40, 19, 8.6, '#83cb9f', 0.5),
  hill(17, -42, 22, 9.2, '#88cfa0', 0.45),
  hill(47, -38, 20, 7.6, '#7fc797', 0.5),
  hill(-50, -34, 19, 8, '#7fc797', 0.6),
  // logo atrás das árvores
  hill(-3, -29, 19, 4.7, '#6cba78', 0.45),
  hill(-33, -25, 16, 5.2, '#66b472', 0.5),
  hill(29, -26, 18, 5.4, '#69b775', 0.5),
];

const tree = (
  shape: Tree['shape'],
  x: number,
  z: number,
  size: number,
  low = '#6bb98a',
  high = '#b4e39c',
): Tree => ({ shape, x, z, size, colors: [low, high] });

export const TREES: Tree[] = [
  tree('round', -10.2, -8.6, 1, '#2f8f5b', '#8fd163'),
  tree('tall', -6.3, -10.2, 0.92, '#37996a', '#a2da72'),
  tree('round', 8.6, -9.4, 1.02, '#2c8a57', '#8ace60'),
  tree('tall', 12.6, -9, 1.05, '#37996a', '#a2da72'),
  tree('tall', -14.4, -9.6, 1.1, '#34956a', '#9ad66d'),
  tree('round', 1.9, -10.8, 0.74, '#349461', '#97d568'),
  // segunda fileira, mais clara por causa da distância
  tree('tall', -9.4, -15.5, 1.02),
  tree('round', -3.2, -17, 0.95),
  tree('tall', 5.4, -16.5, 1.1),
  tree('round', 11.2, -16, 1),
  tree('tall', 16.8, -14.5, 1.06),
  tree('round', -18.8, -14.5, 0.98),
];

const GREEN = ['#2f9156', '#86cd5a'] as const;
const LIGHT_GREEN = ['#3a9c5e', '#9ad564'] as const;

/** Fileira atrás da cerca. */
export function BACK_BUSHES(random: Random): Bush[] {
  const row: Bush[] = [];
  for (let x = -14.5; x <= 14.6; x += 1.62) {
    row.push({
      x: x + random.range(-0.2, 0.2),
      z: -5.62 + random.range(-0.12, 0.12),
      size: random.range(1.15, 1.45),
      colors: [random.pick([GREEN[0], LIGHT_GREEN[0]]), random.pick([GREEN[1], LIGHT_GREEN[1]])],
    });
  }
  return row;
}

export const SIDE_BUSHES: Bush[] = [
  { x: -7.55, z: -2.6, size: 0.95, colors: GREEN, flowers: '#ff8fb0' },
  { x: -8.1, z: -0.7, size: 1.2, colors: GREEN },
  { x: -7.75, z: 1.5, size: 1, colors: LIGHT_GREEN },
  { x: -8.6, z: 3.2, size: 1.25, colors: GREEN, flowers: '#ff8fb0' },
  { x: 7.7, z: -2.5, size: 1.05, colors: GREEN, flowers: '#fff0a0' },
  { x: 8.4, z: -0.6, size: 1.25, colors: LIGHT_GREEN },
  { x: 7.75, z: 1.6, size: 0.98, colors: GREEN },
  { x: 8.7, z: 3.3, size: 1.3, colors: GREEN, flowers: '#fff0a0' },
];
