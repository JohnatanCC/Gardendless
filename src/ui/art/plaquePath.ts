import type { Random } from '@/core/random';

type Point = [number, number];

interface PlaqueShape {
  corner?: number;
  /** Quanto os lados podem entortar. */
  crooked?: number;
  /** Lasquinhas na borda de cima e na de baixo. */
  chips?: boolean;
  margin?: number;
}

const fixed = ([x, y]: Point) => `${x.toFixed(1)},${y.toFixed(1)}`;

/** Contorno de placa feita à mão: retângulo meio torto, cantos macios e uma lasca ou outra. */
export function plaquePath(
  width: number,
  height: number,
  random: Random,
  { corner = 9, crooked = 3, chips = true, margin = 2 }: PlaqueShape = {},
) {
  const off = () => margin + random.next() * crooked;
  const corners: Point[] = [
    [off(), off()],
    [width - off(), off()],
    [width - off(), height - off()],
    [off(), height - off()],
  ];
  let path = '';
  corners.forEach((point, i) => {
    const previous = corners[(i + 3) % 4];
    const next = corners[(i + 1) % 4];
    const toward = ([x, y]: Point, distance: number): Point => {
      const length = Math.hypot(x - point[0], y - point[1]);
      return [
        point[0] + ((x - point[0]) / length) * distance,
        point[1] + ((y - point[1]) / length) * distance,
      ];
    };
    path += `${i ? 'L' : 'M'}${fixed(toward(previous, corner))}`;
    path += `Q${fixed(point)} ${fixed(toward(next, corner))}`;

    const isFlat = i % 2 === 0;
    const chance = width > 95 ? 0.72 : 0.35;
    if (chips && isFlat && width > 60 && random.next() < chance) {
      const length = Math.hypot(next[0] - point[0], next[1] - point[1]);
      const middle = (0.16 + random.next() * 0.6) * length;
      const inward = i ? -4.5 : 4.5;
      const tip = toward(next, middle);
      path += `L${fixed(toward(next, middle - 6))}`;
      path += `L${fixed([tip[0], tip[1] + inward])}`;
      path += `L${fixed(toward(next, middle + 5))}`;
    }
  });
  return `${path}Z`;
}
