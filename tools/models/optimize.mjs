/**
 * Deixa o modelo de uma planta leve o bastante para o jogo. Uso:
 *
 *   npm run model -- <entrada.glb> <saida.glb> [triângulos]
 *
 * Só escolhe quais vértices ficam; não move nenhum. Ossos, animações, costuras da pintura e
 * máscaras continuam iguais. O rosto não é tocado, porque os olhos são desenhados sobre ele.
 *
 * Cada peça sai com três níveis de detalhe (perto, longe e sombra) sobre os mesmos vértices, um
 * depois do outro na lista de triângulos. Os trechos ficam em `extras.levels`, que o jogo lê em
 * `src/engine/render/detail.ts`. Outros programas mostram os três níveis sobrepostos.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

/** Quanto cada atributo pesa na escolha: normal segura o relevo e cor segura as máscaras. */
const WEIGHTS = { NORMAL: 0.5, TEXCOORD_0: 0.5, COLOR_0: 1 };
const KEEP = /rosto/;
/** Níveis simplificados: parte dos triângulos que fica e o maior desvio aceito. */
const LEVELS = [
  { ratio: 0.3, error: 0.008 }, // longe
  { ratio: 0.12, error: 0.02 }, // sombra
];

const [input, output, budget = '40000'] = process.argv.slice(2);
if (!input || !output) {
  console.error('Uso: npm run model -- <entrada.glb> <saida.glb> [triângulos]');
  process.exit(1);
}

await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document = await io.read(input);

const pieces = document
  .getRoot()
  .listMeshes()
  .flatMap((mesh) => mesh.listPrimitives().map((primitive) => ({ name: mesh.getName(), primitive })));
const triangles = ({ primitive }) => primitive.getIndices().getCount() / 3;
const sum = (list) => list.reduce((total, piece) => total + triangles(piece), 0);

const fixed = pieces.filter(({ name }) => KEEP.test(name));
const flexible = pieces.filter(({ name }) => !KEEP.test(name));
const ratio = Math.min(1, (Number(budget) - sum(fixed)) / sum(flexible));
if (ratio <= 0) throw new Error('O rosto sozinho já passa do limite pedido.');

for (const piece of flexible) {
  const { name, primitive } = piece;
  const before = triangles(piece);
  const { indices, error } = simplify(primitive, ratio);
  keepOnly(primitive, indices);
  console.log(`${name}: ${before} -> ${indices.length / 3} (desvio ${(error * 100).toFixed(2)}%)`);
}
console.log(`total: ${sum(pieces)}`);
for (const { name, primitive } of flexible) console.log(`${name}: ${addLevels(primitive)}`);
await io.write(output, document);

/** Acrescenta os níveis simplificados no fim da lista de triângulos. */
function addLevels(primitive) {
  const full = primitive.getIndices().getArray();
  const lists = [full, ...LEVELS.map(({ ratio, error }) => simplify(primitive, ratio, error).indices)];
  let start = 0;
  const levels = lists.map(({ length }) => {
    start += length;
    return [start - length, length];
  });
  const all = new full.constructor(start);
  lists.forEach((list, i) => all.set(list, levels[i][0]));
  primitive.setIndices(primitive.getIndices().clone().setArray(all));
  primitive.setExtras({ ...primitive.getExtras(), levels });
  return lists.map(({ length }) => length / 3).join(' / ');
}

function simplify(primitive, ratio, maxError = 1) {
  const position = primitive.getAttribute('POSITION');
  const count = position.getCount();
  const used = Object.keys(WEIGHTS)
    .map((semantic) => ({ weight: WEIGHTS[semantic], accessor: primitive.getAttribute(semantic) }))
    .filter(({ accessor }) => accessor);
  const weights = used.flatMap(({ weight, accessor }) =>
    Array(accessor.getElementSize()).fill(weight),
  );

  const positions = new Float32Array(count * 3);
  const attributes = new Float32Array(count * weights.length);
  for (let i = 0; i < count; i++) {
    positions.set(position.getElement(i, []), i * 3);
    attributes.set(
      used.flatMap(({ accessor }) => accessor.getElement(i, [])),
      i * weights.length,
    );
  }
  const source = Uint32Array.from(primitive.getIndices().getArray());
  const target = Math.floor((source.length * ratio) / 3) * 3;
  const [indices, error] = MeshoptSimplifier.simplifyWithAttributes(
    source, positions, 3, attributes, weights.length, weights, null, target, maxError,
  );
  return { indices, error };
}

/** Joga fora os vértices sem uso e ordena o resto do jeito que a placa de vídeo lê mais rápido. */
function keepOnly(primitive, indices) {
  const [remap, unique] = MeshoptEncoder.reorderMesh(indices, true, true);
  for (const semantic of primitive.listSemantics()) {
    const accessor = primitive.getAttribute(semantic);
    const size = accessor.getElementSize();
    const old = accessor.getArray();
    const compact = new old.constructor(unique * size);
    remap.forEach((to, from) => {
      if (to !== 0xffffffff) compact.set(old.subarray(from * size, (from + 1) * size), to * size);
    });
    primitive.setAttribute(semantic, accessor.clone().setArray(compact));
  }
  const small = unique <= 65535 ? Uint16Array.from(indices) : indices;
  primitive.setIndices(primitive.getIndices().clone().setArray(small));
  for (const accessor of document.getRoot().listAccessors()) {
    if (accessor.listParents().length <= 1) accessor.dispose();
  }
}
