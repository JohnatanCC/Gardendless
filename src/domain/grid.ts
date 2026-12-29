import type { Cell, GardenMap, Grid, Terrain } from './types';

export const gridWidth = (grid: Grid) => grid.cols * grid.tile;
export const gridDepth = (grid: Grid) => grid.rows * grid.tile;

export const sameCell = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row;

export const isInside = (grid: Grid, { col, row }: Cell) =>
  col >= 0 && row >= 0 && col < grid.cols && row < grid.rows;

/** Centro do quadrado no mundo 3D. O jardim fica centralizado na origem. */
export const cellCenter = (grid: Grid, { col, row }: Cell) => ({
  x: -gridWidth(grid) / 2 + grid.tile * (col + 0.5),
  z: -gridDepth(grid) / 2 + grid.tile * (row + 0.5),
});

/** Quadrado que contém o ponto, ou `null` se o ponto estiver fora do jardim. */
export function cellAt(grid: Grid, x: number, z: number): Cell | null {
  const cell = {
    col: Math.floor((x + gridWidth(grid) / 2) / grid.tile),
    row: Math.floor((z + gridDepth(grid) / 2) / grid.tile),
  };
  return isInside(grid, cell) ? cell : null;
}

const steps = (a: Cell, b: Cell) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

/** Vizinhas de lado, na frente ou atrás. Na diagonal não conta. */
export const areNeighbours = (a: Cell, b: Cell) => steps(a, b) === 1;

export const terrainAt = (map: GardenMap, cell: Cell): Terrain =>
  map.water.some((water) => sameCell(water, cell)) ? 'water' : 'land';

/** Quadrado mais próximo que passa no teste, começando pelo próprio. */
export function nearestCell(grid: Grid, from: Cell, accepts: (cell: Cell) => boolean): Cell | null {
  let best: Cell | null = null;
  let bestSteps = Infinity;
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const cell = { col, row };
      const distance = steps(cell, from);
      if (distance < bestSteps && accepts(cell)) {
        best = cell;
        bestSteps = distance;
      }
    }
  }
  return best;
}
