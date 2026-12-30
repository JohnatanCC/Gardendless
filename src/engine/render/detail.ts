import type { BufferGeometry, Mesh } from 'three';

/** Níveis gravados por `tools/models/optimize.mjs`, nesta ordem. */
const ORDER = ['near', 'far', 'shadow'] as const;
export type Detail = (typeof ORDER)[number];

/** Trecho da lista de triângulos de um nível. Modelo sem níveis usa sempre tudo. */
function rangeOf(geometry: BufferGeometry, detail: Detail): [start: number, count: number] {
  const levels = geometry.userData.levels as [number, number][] | undefined;
  return levels?.[ORDER.indexOf(detail)] ?? [0, Infinity];
}

/** Escolhe o nível que a geometria mostra. */
export const setDetail = (geometry: BufferGeometry, detail: Detail) =>
  geometry.setDrawRange(...rangeOf(geometry, detail));

/**
 * Faz a peça trocar de nível sozinha: `current` na tela e o mais simples na sombra. A geometria
 * é dividida por todas as plantas da espécie, então a escolha é feita logo antes de cada desenho.
 */
export function followDetail(mesh: Mesh, current: () => Detail) {
  mesh.onBeforeRender = () => setDetail(mesh.geometry, current());
  mesh.onBeforeShadow = () => setDetail(mesh.geometry, 'shadow');
}

/** Cópia da geometria com um nível só, para mexer nela sem carregar os outros. */
export function onlyDetail(geometry: BufferGeometry, detail: Detail): BufferGeometry {
  const copy = geometry.clone();
  const [start, count] = rangeOf(geometry, detail);
  if (count === Infinity || !geometry.index) return copy;
  copy.setIndex([...geometry.index.array.slice(start, start + count)]);
  copy.setDrawRange(0, Infinity);
  copy.userData = {};
  return copy;
}
