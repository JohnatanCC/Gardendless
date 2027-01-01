/**
 * Faz o modelo leve de um personagem a partir do cheio, sem riscos nem lascas de outra cor:
 *
 *   node tools/models/repintar.mjs <cheio.glb> <pintura.jpg> <pasta de saída> <triângulos> [opção=valor ...]
 *
 * O Meshy entrega a pintura em milhares de retalhos, e a redução faz triângulos que atravessam de um para
 * outro. Aqui a malha é reduzida só pela forma; depois `repintar.py` desfaz as dobras, abre um mapa novo, com
 * poucos retalhos, e passa as cores do modelo cheio para ele. Ossos e animações não mudam. Peças com `rosto`
 * no nome ficam como estão (`guardar=` troca). Termine com `padronizar.py`.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';

const [input, painting, output, budget, ...extra] = process.argv.slice(2);
if (!budget) {
  console.error('Uso: repintar.mjs <cheio.glb> <pintura.jpg> <saida> <triângulos> [cracks=...]');
  process.exit(1);
}
const options = Object.fromEntries(extra.map((pair) => pair.split('=')));
const blender =
  process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe';
/** Peças que ficam como estão. A Solar usa `guardar=nada`: o rosto dela divide a pintura com o corpo. */
const KEEP = new RegExp(options.guardar ?? 'rosto');

await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document = await io.read(input);
const pieces = document
  .getRoot()
  .listMeshes()
  .flatMap((mesh) =>
    mesh.listPrimitives().map((primitive) => ({ name: mesh.getName(), primitive })),
  )
  .filter(({ name }) => !KEEP.test(name));
const total = pieces.reduce((sum, { primitive }) => sum + primitive.getIndices().getCount() / 3, 0);

const shrink = Object.fromEntries(
  (options.encolher ?? '')
    .split(',')
    .filter(Boolean)
    .map((each) => {
      const [name, size] = each.split(':');
      return [name, Number(size)];
    }),
);

const work = mkdtempSync(join(tmpdir(), 'repintar-'));
const save = (name, array) =>
  writeFileSync(join(work, name), Buffer.from(array.buffer, array.byteOffset, array.byteLength));
mkdirSync(output, { recursive: true });
for (const { name, primitive } of pieces) {
  const positions = floats(primitive, 'POSITION');
  const normals = floats(primitive, 'NORMAL');
  if (shrink[name]) {
    // de cima, mantendo a altura; a normal acompanha
    for (let i = 0; i < positions.length; i++) {
      if (i % 3 === 1) normals[i] *= shrink[name];
      else positions[i] *= shrink[name];
    }
  }
  const indices = Uint32Array.from(primitive.getIndices().getArray());
  save(`${name}.fP`, positions);
  save(`${name}.fU`, floats(primitive, 'TEXCOORD_0'));
  save(`${name}.fI`, indices);
  save(`${name}.fN`, normals);
  const bones = boneGroups(primitive);
  save(`${name}.G`, bones);
  const light = reduce(primitive, positions, normals, bones, indices, Number(budget) / total);
  save(`${name}.P`, positions);
  save(`${name}.N`, normals);
  save(`${name}.I`, light);
}
const paintings = [[resolve(painting), resolve(output, 'body.jpg')]];
if (options.cracks) paintings.push([resolve(options.cracks), resolve(output, 'cracks.jpg')]);
writeFileSync(
  join(work, 'pedido.json'),
  JSON.stringify({
    pecas: pieces.map(({ name }) => ({ nome: name })),
    pinturas: paintings.map((pair) => pair.map((path) => path.replaceAll('\\', '/'))),
    lado: 2048,
    angulo: Number(options.angulo ?? 62),
    margem: 0.002,
    alcance: Number(options.alcance ?? 0.008),
    cola: Number(options.cola ?? 0.0018),
    // quanto da cola vale num vinco; 1 trata tudo igual e confia nas normais do arquivo
    vinco: Number(options.vinco ?? 0.25),
    normais: options.normais ?? 'arquivo',
  }),
);
const script = join(dirname(fileURLToPath(import.meta.url)), 'repintar.py');
const log = execFileSync(
  blender,
  [
    '-b',
    '--factory-startup',
    '--python-exit-code',
    '3',
    '-P',
    script,
    '--',
    work.replaceAll('\\', '/'),
  ],
  { encoding: 'utf8', maxBuffer: 1 << 28 },
);
console.log(
  log
    .split('\n')
    .filter((line) => /^(LIMPO|PECA|TEMPO)/.test(line))
    .join('\n'),
);

for (const { name, primitive } of pieces) {
  const next = JSON.parse(readFileSync(join(work, `${name}.novo.json`), 'utf8'));
  for (const semantic of primitive.listSemantics()) {
    const accessor = primitive.getAttribute(semantic);
    const old = accessor.getArray();
    const size = accessor.getElementSize();
    let array;
    if (semantic === 'POSITION') array = Float32Array.from(next.P);
    else if (semantic === 'NORMAL') array = Float32Array.from(next.N);
    else if (semantic === 'TEXCOORD_0') array = Float32Array.from(next.U);
    else {
      array = new old.constructor(next.de.length * size);
      next.de.forEach((from, to) =>
        array.set(old.subarray(from * size, (from + 1) * size), to * size),
      );
    }
    const clone = accessor.clone().setArray(array);
    if (['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(semantic)) clone.setNormalized(false);
    primitive.setAttribute(semantic, clone);
  }
  primitive.setIndices(primitive.getIndices().clone().setArray(Uint32Array.from(next.I)));
}
for (const accessor of document.getRoot().listAccessors()) {
  if (accessor.listParents().length <= 1) accessor.dispose();
}
await io.write(join(output, 'model.glb'), document);
rmSync(work, { recursive: true });

/** O maior lado da caixa em volta dos pontos. */
function extent(points) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  points.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return Math.max(...high.map((value, k) => value - low[k]));
}

/** O arquivo pode guardar números inteiros no lugar de decimais; aqui saem sempre decimais. */
function floats(primitive, semantic) {
  const accessor = primitive.getAttribute(semantic);
  const size = accessor.getElementSize();
  const array = new Float32Array(accessor.getCount() * size);
  for (let i = 0; i < accessor.getCount(); i++) array.set(accessor.getElement(i, []), i * size);
  return array;
}

/**
 * Com `soltas=sim`, um número para cada conjunto de ossos e pesos: a cabeça e o antebraço dos zumbis se soltam,
 * e pontos no mesmo lugar, mas de peças diferentes, não podem virar um. Sem a opção, tudo é uma peça só.
 */
function boneGroups(primitive) {
  const groups = new Uint32Array(primitive.getAttribute('POSITION').getCount());
  if (options.soltas !== 'sim') return groups;
  const lists = ['JOINTS_0', 'WEIGHTS_0'].map((name) => primitive.getAttribute(name).getArray());
  const seen = new Map();
  return groups.map((_, i) => {
    // osso sem peso não conta: o número dele é qualquer um
    const [joints, weights] = lists.map((list) => list.subarray(i * 4, i * 4 + 4));
    const key = [...joints]
      .map((joint, k) => [joint, weights[k]])
      .filter(([, weight]) => weight > 0)
      .sort((a, b) => a[0] - b[0])
      .join();
    if (!seen.has(key)) seen.set(key, seen.size);
    return seen.get(key);
  });
}

/**
 * Peças que se encostam em pontos no mesmo lugar travam o redutor. Cada uma recebe um número diferente do das
 * vizinhas, para ser afastada delas durante a redução.
 */
function spread(points, triangles) {
  const count = points.length / 3;
  const parent = Uint32Array.from({ length: count }, (_, i) => i);
  const root = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let t = 0; t < triangles.length; t += 3) {
    parent[root(triangles[t + 1])] = root(triangles[t]);
    parent[root(triangles[t + 2])] = root(triangles[t]);
  }
  const places = new Map();
  for (let i = 0; i < count; i++) {
    const key = points.subarray(i * 3, i * 3 + 3).join();
    places.set(key, [...(places.get(key) ?? []), root(i)]);
  }
  const touching = new Map();
  for (const roots of places.values()) {
    for (const a of roots) {
      for (const b of roots) if (a !== b) touching.set(a, (touching.get(a) ?? new Set()).add(b));
    }
  }
  const shelf = new Map();
  for (const [piece, others] of touching) {
    const taken = new Set([...others].map((other) => shelf.get(other)));
    let free = 0;
    while (taken.has(free)) free++;
    shelf.set(piece, free);
  }
  return Uint32Array.from({ length: count }, (_, i) => shelf.get(root(i)) ?? 0);
}

/**
 * Reduz só pela forma. Pontos repetidos viram um, e a lista vai sem as cópias: o redutor não mexe em ponto
 * que tenha outro no mesmo lugar, e as costuras da pintura segurariam quase tudo.
 */
function reduce(primitive, positions, normals, bones, indices, ratio) {
  const places = new Map();
  const from = [];
  const unique = Uint32Array.from({ length: positions.length / 3 }, (_, i) => {
    const key = `${positions.subarray(i * 3, i * 3 + 3).join()},${bones[i]}`;
    if (!places.has(key)) places.set(key, from.push(i) - 1);
    return places.get(key);
  });
  const whole = [];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [unique[indices[t]], unique[indices[t + 1]], unique[indices[t + 2]]];
    if (a !== b && b !== c && a !== c) whole.push(a, b, c);
  }
  const colors = primitive.getAttribute('COLOR_0');
  const width = colors ? 4 : 3;
  const places3 = new Float32Array(from.length * 3);
  const attributes = new Float32Array(from.length * width);
  from.forEach((i, to) => {
    places3.set(positions.subarray(i * 3, i * 3 + 3), to * 3);
    attributes.set(normals.subarray(i * 3, i * 3 + 3), to * width);
    if (colors) attributes[to * width + 3] = colors.getElement(i, [])[0];
  });
  const shelves = spread(places3, whole);
  const size = extent(places3);
  for (let i = 0; i < from.length; i++) places3[i * 3] += shelves[i] * size * 1.5;
  // o peso da normal é medido pelo tamanho do modelo, que cresceu ao separar as peças
  const keep = size / extent(places3);
  const weights = (colors ? [0.5, 0.5, 0.5, 1] : [0.5, 0.5, 0.5]).map((weight) => weight * keep);
  const target = Math.round((whole.length / 3) * ratio) * 3;
  const [light, error] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(whole),
    places3,
    3,
    attributes,
    width,
    weights,
    null,
    target,
    1,
    ['LockBorder'], // as beiradas entre duas peças continuam casadas
  );
  console.log(
    `reduzido: ${whole.length / 3} -> ${light.length / 3} (desvio ${(error * 100).toFixed(2)}%)`,
  );
  return light.map((i) => from[i]);
}
