/**
 * Conserta a cor dos triângulos que a redução estragou (ver remendar.py). Cada um passa a usar um ponto só
 * da pintura, com a cor que o modelo cheio tem ali. Uso, depois de reduzir:
 *
 *   node tools/models/remendar.mjs <modelo.glb> <pasta de trabalho>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const [file, work] = process.argv.slice(2);
const blender =
  process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document = await io.read(file);
const [primitive] = document
  .getRoot()
  .listMeshes()
  .flatMap((mesh) => mesh.listPrimitives());
const indices = primitive.getIndices();
const array = (semantic) => Array.from(primitive.getAttribute(semantic).getArray());

const [question, answer] = [`${work}/triangulos.json`, `${work}/remendos.json`];
writeFileSync(
  question,
  JSON.stringify({ p: array('POSITION'), u: array('TEXCOORD_0'), i: Array.from(indices.getArray()) }),
);
const script = new URL('./remendar.py', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const log = execFileSync(blender, [
  ...['-b', '--factory-startup', '--python-exit-code', '3', '-P', decodeURIComponent(script)],
  ...['--', work, question, answer],
]);
console.log(/remendos.*/.exec(log.toString())?.[0]);

const patches = Object.entries(JSON.parse(readFileSync(answer, 'utf8')));
const list = Uint32Array.from(indices.getArray());
const count = primitive.getAttribute('POSITION').getCount();
const copied = [];
for (const [triangle] of patches) {
  for (let corner = 0; corner < 3; corner++) {
    const at = triangle * 3 + corner;
    copied.push(list[at]);
    list[at] = count + copied.length - 1;
  }
}
for (const semantic of primitive.listSemantics()) {
  const accessor = primitive.getAttribute(semantic);
  const size = accessor.getElementSize();
  const old = accessor.getArray();
  const all = new old.constructor(old.length + copied.length * size);
  all.set(old);
  copied.forEach((from, i) => {
    const value = semantic === 'TEXCOORD_0' ? patches[Math.floor(i / 3)][1] : old.subarray(from * size, (from + 1) * size);
    all.set(value, (count + i) * size);
  });
  accessor.setArray(all);
}
indices.setArray(count + copied.length <= 65535 ? Uint16Array.from(list) : list);
await io.write(file, document);
