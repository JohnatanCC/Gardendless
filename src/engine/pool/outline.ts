import type { Cell } from '@/domain/types';

type Point = readonly [number, number];

/** Um trecho reto da borda, em cantos de quadrado. `normal` aponta para dentro da água. */
export interface Edge {
  from: Point;
  to: Point;
  normal: Point;
}
/** Uma volta fechada: o contorno de uma piscina ou de uma ilha dentro dela. */
export type Loop = Edge[];

const samePoint = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

/** Contorno dos quadrados de água. Quadrados vizinhos se juntam em uma piscina só. */
export function traceOutline(cells: readonly Cell[]): Loop[] {
  const wet = new Set(cells.map(({ col, row }) => `${col},${row}`));
  const isWet = (col: number, row: number) => wet.has(`${col},${row}`);

  const open = new Set<Edge & { cell: string }>();
  for (const { col, row } of cells) {
    const cell = `${col},${row}`;
    if (!isWet(col, row - 1))
      open.add({ from: [col, row], to: [col + 1, row], normal: [0, 1], cell });
    if (!isWet(col + 1, row))
      open.add({ from: [col + 1, row], to: [col + 1, row + 1], normal: [-1, 0], cell });
    if (!isWet(col, row + 1))
      open.add({ from: [col + 1, row + 1], to: [col, row + 1], normal: [0, -1], cell });
    if (!isWet(col - 1, row))
      open.add({ from: [col, row + 1], to: [col, row], normal: [1, 0], cell });
  }

  const loops: Loop[] = [];
  while (open.size) {
    const loop: Loop = [];
    let edge = open.values().next().value;
    while (edge) {
      open.delete(edge);
      const last = loop.at(-1);
      if (last && samePoint(last.normal, edge.normal)) last.to = edge.to;
      else loop.push({ from: edge.from, to: edge.to, normal: edge.normal });
      const { to, cell } = edge;
      const next = [...open].filter((candidate) => samePoint(candidate.from, to));
      // quando dois quadrados só se tocam no canto, cada um fica com a sua volta
      edge = next.find((candidate) => candidate.cell === cell) ?? next[0];
    }
    if (loop.length > 1 && samePoint(loop[0].normal, loop.at(-1)!.normal)) {
      loop[0].from = loop.pop()!.from;
    }
    loops.push(loop);
  }
  return loops;
}
