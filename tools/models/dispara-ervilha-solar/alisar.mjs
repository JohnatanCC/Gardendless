/**
 * Achata o sulco em volta dos olhos da Dispara-ervilha-solar:
 *
 *   node tools/models/dispara-ervilha-solar/alisar.mjs <cheio.glb> <saida.glb>
 *
 * Os olhos são desenhados pelo material, sobre a peça `rosto`, num mapa que é uma projeção reta do modelo. Os
 * pontos só andam na direção dessa projeção: a pele muda de altura e o desenho dos olhos fica no lugar. A emenda
 * entre `rosto` e `corpo` passa pelo fundo do sulco, por isso as duas peças são tratadas como uma só.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const [input, output] = process.argv.slice(2);
if (!output) {
  console.error('Uso: alisar.mjs <cheio.glb> <saida.glb>');
  process.exit(1);
}
/** Os mesmos de `measurements.ts`: centro, raios e inclinação de cada olho. */
const EYES = [
  { center: [-12.80308, -1.72818], radii: [7.92384, 6.29539], tilt: -1.50392 },
  { center: [2.77393, 3.83783], radii: [8.91449, 7.35234], tilt: -1.71771 },
];
/** Onde o sulco começa e acaba, em raios do olho, e até onde a pele em volta serve de molde. */
const [INSIDE, OUTSIDE, SKIN] = [0.82, 1.3, 1.75];
/** Mais longe que isso da pele já é pétala ou tubo. */
const OTHER_PART = 0.02;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document = await io.read(input);
const primitives = document
  .getRoot()
  .listMeshes()
  .map((mesh) => ({ name: mesh.getName(), primitive: mesh.listPrimitives()[0] }));
const face = primitives.find(({ name }) => name === 'rosto').primitive;
const read = (primitive, semantic) => {
  const accessor = primitive.getAttribute(semantic);
  return Array.from({ length: accessor.getCount() }, (_, i) => accessor.getElement(i, []));
};

// pontos no mesmo lugar são um só, também entre as duas peças
const places = new Map();
const at = [];
const pieces = primitives.map(({ primitive }) => {
  const place = read(primitive, 'POSITION').map((point) => {
    const key = point.map((x) => Math.round(x * 20000)).join();
    if (!places.has(key)) places.set(key, at.push(point) - 1);
    return places.get(key);
  });
  return { primitive, place, indices: primitive.getIndices().getArray() };
});
const count = at.length;
const triangles = pieces.flatMap(({ place, indices }) =>
  Array.from({ length: indices.length / 3 }, (_, t) =>
    [0, 1, 2].map((k) => place[indices[t * 3 + k]]),
  ),
);

const neighbours = Array.from({ length: count }, () => new Set());
for (const corners of triangles) {
  corners.forEach((a, k) => {
    const b = corners[(k + 1) % 3];
    if (a === b) return;
    neighbours[a].add(b);
    neighbours[b].add(a);
  });
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a) => a.map((x) => x / (Math.hypot(...a) || 1));

/** Resolve mínimos quadrados: linhas de termos contra valores. */
function solve(rows, values) {
  const n = rows[0].length;
  const m = Array.from({ length: n }, () => Array(n + 1).fill(0));
  rows.forEach((row, i) => {
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) m[a][b] += row[a] * row[b];
      m[a][n] += row[a] * values[i];
    }
  });
  for (let a = 0; a < n; a++) {
    let best = a;
    for (let b = a; b < n; b++) if (Math.abs(m[b][a]) > Math.abs(m[best][a])) best = b;
    [m[a], m[best]] = [m[best], m[a]];
    for (let b = 0; b < n; b++) {
      if (b === a) continue;
      const factor = m[b][a] / m[a][a];
      for (let c = a; c <= n; c++) m[b][c] -= factor * m[a][c];
    }
  }
  return m.map((row, a) => row[n] / row[a]);
}

// o mapa dos olhos, medido na peça do rosto, vale para o modelo inteiro; a direção dele é a que não o muda
const known = read(face, 'POSITION').map((point) => [...point, 1]);
const drawing = read(face, 'TEXCOORD_1');
const maps = [0, 1].map((k) =>
  solve(
    known,
    drawing.map((uv) => (uv[k] - 0.5) * 60),
  ),
);
const eye = at.map((point) => maps.map((map) => dot(point, map) + map[3]));
const axis = unit(cross(...maps));
const height = at.map((point) => dot(point, axis));

const distance = ([u, v], { center, radii, tilt }) => {
  const [x, y] = [u - center[0], v - center[1]];
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  return Math.hypot((x * c + y * s) / radii[0], (x * s - y * c) / radii[1]);
};
const onFace = new Set(pieces.find(({ primitive }) => primitive === face).place);
const next = [...at];
const touched = new Set();
for (const shape of EYES) {
  const terms = ([u, v]) => {
    const [x, y] = [(u - shape.center[0]) / 12, (v - shape.center[1]) / 12];
    return [1, x, y, x * x, x * y, y * y, x ** 3, x * x * y, x * y * y, y ** 3];
  };
  const far = eye.map((e) => distance(e, shape));
  // o meio do olho e a pele em volta servem de molde; pétala, tubo e a nuca vão ficando de fora
  const disc = height.filter((_, i) => far[i] < INSIDE && onFace.has(i)).sort((a, b) => a - b);
  const middle = disc[disc.length >> 1];
  let skin = at
    .map((_, i) => i)
    .filter((i) => far[i] < SKIN && (far[i] < INSIDE || far[i] > OUTSIDE))
    .filter((i) => (far[i] < INSIDE ? onFace.has(i) : Math.abs(height[i] - middle) < 0.1));
  const level = (i) => terms(eye[i]).reduce((sum, term, k) => sum + term * surface[k], 0);
  let surface;
  for (const limit of [0.06, 0.04, 0.03, OTHER_PART, OTHER_PART]) {
    surface = solve(
      skin.map((i) => terms(eye[i])),
      skin.map((i) => height[i]),
    );
    skin = skin.filter((i) => Math.abs(height[i] - level(i)) < limit);
  }
  const free = new Set(
    at
      .map((_, i) => i)
      .filter((i) => far[i] >= INSIDE && far[i] <= OUTSIDE)
      .filter((i) => Math.abs(height[i] - level(i)) < OTHER_PART * 1.5),
  );
  // o que sobra de diferença nas beiradas entra aos poucos
  const rest = height.map((h, i) => (free.has(i) ? 0 : h - level(i)));
  for (let step = 0; step < 1500; step++) {
    for (const i of free) {
      let sum = 0;
      for (const other of neighbours[i])
        sum += Math.abs(rest[other]) < OTHER_PART ? rest[other] : 0;
      rest[i] = sum / neighbours[i].size;
    }
  }
  // perto do tubo e das pétalas o acerto some aos poucos, para não puxar a base deles
  const step = new Map();
  for (const i of free) {
    const gap = level(i) + rest[i] - height[i];
    const fade = Math.min(1, Math.max(0, 2 - Math.abs(gap) / (OTHER_PART / 2)));
    step.set(i, gap * fade);
  }
  for (let pass = 0; pass < 6; pass++) {
    for (const i of free) {
      let sum = step.get(i) * 2;
      for (const other of neighbours[i]) sum += step.get(other) ?? 0;
      step.set(i, sum / (neighbours[i].size + 2));
    }
  }
  let moved = 0;
  for (const i of free) {
    moved = Math.max(moved, Math.abs(step.get(i)));
    next[i] = at[i].map((x, k) => x + axis[k] * step.get(i));
    touched.add(i);
    for (const other of neighbours[i]) touched.add(other);
  }
  console.log(
    `olho: molde de ${skin.length} pontos, ${free.size} alisados, até ${moved.toFixed(4)}`,
  );
}

const normals = Array.from({ length: count }, () => [0, 0, 0]);
for (const [a, b, c] of triangles) {
  const side = (to) => next[to].map((x, k) => x - next[a][k]);
  const normal = cross(side(b), side(c));
  for (const i of [a, b, c]) normals[i] = normals[i].map((x, k) => x + normal[k]);
}
for (const { primitive, place } of pieces) {
  const position = primitive.getAttribute('POSITION');
  const normal = primitive.getAttribute('NORMAL');
  place.forEach((from, i) => {
    if (!touched.has(from)) return;
    position.setElement(i, next[from]);
    normal.setElement(i, unit(normals[from]));
  });
}
await io.write(output, document);
