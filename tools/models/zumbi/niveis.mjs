/**
 * Acrescenta ao zumbi uma versão mais simples da malha, a do contorno.
 * Uso: node tools/models/zumbi/niveis.mjs <entrada.glb> <saida.glb>
 *
 * Ela ignora as costuras da pintura, que o contorno não usa, e por isso fica muito mais leve que as
 * de `optimize.mjs`. O jogo lê os trechos em `src/engine/render/detail.ts`.
 */
import { NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';

const [input, output, ink = 3000] = process.argv.slice(2);
const INK = { triangles: Number(ink), error: 0.01 };

await MeshoptSimplifier.ready;
const io = new NodeIO();
const document = await io.read(input);
const [primitive] = document.getRoot().listMeshes()[0].listPrimitives();
const positions = primitive.getAttribute('POSITION').getArray();
const [near] = primitive.getExtras().levels ?? [[0, undefined]];
const full = Uint32Array.from(primitive.getIndices().getArray()).slice(near[0], near[1]);

// um vértice só para cada ponto do espaço que segue os mesmos ossos
const joints = primitive.getAttribute('JOINTS_0').getArray();
const weights = primitive.getAttribute('WEIGHTS_0').getArray();
const first = new Map();
const points = [];
const origin = [];
const welded = Array.from(full, (i) => {
  const point = positions.subarray(i * 3, i * 3 + 3);
  const bones = [joints, weights].map((list) => list.subarray(i * 4, i * 4 + 4).join());
  const key = [...point, ...bones].join();
  if (!first.has(key)) {
    first.set(key, origin.length);
    origin.push(i);
    points.push(...point);
  }
  return first.get(key);
});

// peças que se encostam repetem arestas, e o redutor para de reduzir quando encontra uma
const edges = new Set();
const clean = [];
for (let t = 0; t < welded.length; t += 3) {
  const corners = welded.slice(t, t + 3);
  const sides = corners.map((corner, k) => `${corner}-${corners[(k + 1) % 3]}`);
  if (sides.some((side) => edges.has(side))) continue;
  sides.forEach((side) => edges.add(side));
  clean.push(...corners);
}

const simpler = ({ triangles, error }) =>
  MeshoptSimplifier.simplify(
    Uint32Array.from(clean), Float32Array.from(points), 3, triangles * 3, error,
  )[0].map((i) => origin[i]);

const lists = [full, simpler(INK)];
let start = 0;
const levels = lists.map(({ length }) => [(start += length) - length, length]);
const all = new Uint16Array(start);
lists.forEach((list, i) => all.set(list, levels[i][0]));
primitive.setIndices(primitive.getIndices().clone().setArray(all));
primitive.setExtras({ levels });
for (const accessor of document.getRoot().listAccessors()) {
  if (accessor.listParents().length <= 1) accessor.dispose();
}
await io.write(output, document);
console.log('triângulos:', lists.map(({ length }) => length / 3).join(' / '));
