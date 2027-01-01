/**
 * Solta as mangas do zumbi-básico do paletó. As duas vieram numa malha só, com pontos da barra presos ao braço:
 * ao erguer os braços para comer, ou segurar a bandeira e a porta, a frente do paletó subia junto, feito asa.
 *
 *   node tools/models/zumbi/mangas.mjs <entrada.glb> <saida.glb>
 *
 * Parado, nada muda de lugar. Onde a manga encosta no paletó, cada triângulo fica com um lado só, e os buracos que
 * só apareceriam com o braço erguido são fechados. Termine com `niveis.mjs`.
 */
import { NodeIO } from '@gltf-transform/core';

const [input, output] = process.argv.slice(2);
/** O meio da manga a cada altura, medido em fatias do corpo: [altura, x, z, raio]. */
const SLEEVES = {
  E: [
    [0.5, 0.131, 0.131, 0.057],
    [0.54, 0.136, 0.12, 0.05],
    [0.58, 0.14, 0.113, 0.048],
    [0.62, 0.131, 0.098, 0.045],
    [0.66, 0.127, 0.087, 0.04],
    [0.7, 0.122, 0.084, 0.04],
    [0.74, 0.12, 0.082, 0.04],
  ],
  D: [
    [0.5, -0.226, 0.073, 0.055],
    [0.54, -0.208, 0.067, 0.055],
    [0.58, -0.188, 0.046, 0.055],
    [0.62, -0.177, 0.029, 0.05],
    [0.66, -0.159, 0.021, 0.042],
    [0.7, -0.145, 0.02, 0.04],
    [0.74, -0.138, 0.021, 0.035],
  ],
};
/** Da axila para cima, manga e paletó são o mesmo ombro e dobram juntos. */
const ARMPIT = 0.7;
const SHOULDER = 0.77;
const HEM = 0.5;
/** As pontas rasgadas do punho descem até aqui. */
const CUFF = 0.44;
/** Um pedaço de manga com menos triângulos que isto é um retalho. */
const SCRAP = 60;

const io = new NodeIO();
const document = await io.read(input);
const [primitive] = document.getRoot().listMeshes()[0].listPrimitives();
const names = document
  .getRoot()
  .listSkins()[0]
  .listJoints()
  .map((joint) => joint.getName());
const [first, length] = primitive.getExtras().levels[0];
const triangles = Array.from(
  primitive
    .getIndices()
    .getArray()
    .slice(first, first + length),
);
const rows = (name) => {
  const accessor = primitive.getAttribute(name);
  return Array.from({ length: accessor.getCount() }, (_, i) => accessor.getElement(i, []));
};
const points = rows('POSITION');
const normals = rows('NORMAL');
const maps = rows('TEXCOORD_0');
const bones = rows('JOINTS_0');
const pulls = rows('WEIGHTS_0');

const ease = (value, from, to) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const isArm = (joint) => /^(ante)?braco/.test(names[joint]);
const armPull = (i) =>
  bones[i].reduce((sum, joint, k) => sum + (isArm(joint) ? pulls[i][k] : 0), 0);

/** O antebraço que cai quando o zumbi apanha é uma peça solta: o corte não encosta nele. */
const isLoose = (i) =>
  bones[i].some((joint, k) => names[joint] === 'antebracoE' && pulls[i][k] > 0.5);

// ---------- manga ou paletó?

const keyOf = (i) => points[i].map((value) => value.toFixed(5)).join();
const places = new Map();
points.forEach((_, i) => places.set(keyOf(i), [...(places.get(keyOf(i)) ?? []), i]));

/** Distância até o meio da manga, quanto o ponto olha para fora dela e quanto está do lado do corpo. */
function besideSleeve(i) {
  const [x, y, z] = points[i];
  const list = x > 0 ? SLEEVES.E : SLEEVES.D;
  const above = list.findIndex((item) => item[0] > y);
  const at = above < 0 ? list.length - 2 : Math.max(0, above - 1);
  const t = Math.min(1, Math.max(0, (y - list[at][0]) / (list[at + 1][0] - list[at][0])));
  const [, cx, cz, radius] = list[at].map((value, k) => value + (list[at + 1][k] - value) * t);
  const away = [x - cx, z - cz];
  const distance = Math.hypot(...away);
  const outward = (normals[i][0] * away[0] + normals[i][2] * away[1]) / (distance + 1e-9);
  return { gap: distance - radius, outward, inner: x > 0 ? cx - x : x - cx };
}
/** O peso que veio no modelo já acerta quase tudo; o lugar só corrige o que está encostado no paletó. */
function onSleeve(i) {
  const { gap, outward, inner } = besideSleeve(i);
  if (armPull(i) > 0.9) return !(inner > 0.02 && (gap > 0.012 || (outward < -0.3 && gap > -0.015)));
  return outward > -0.1 && gap < (inner > 0.01 ? 0.012 : 0.028);
}

const sleeve = new Array(points.length).fill(false);
points.forEach(([, y], i) => {
  if (y >= CUFF && armPull(i) > 0.02) sleeve[i] = onSleeve(i);
});
// pontos no mesmo lugar ficam juntos, pela maioria
for (const place of places.values()) {
  const same = place.filter((i) => !isLoose(i));
  const yes = same.filter((i) => sleeve[i]).length * 2 >= same.length;
  for (const i of same) sleeve[i] = yes;
}
// da barra da manga para baixo: a mão é o que se liga a ela sem passar pelo paletó
const neighbours = new Map();
for (let t = 0; t < triangles.length; t += 3) {
  const corners = triangles.slice(t, t + 3).map(keyOf);
  for (const a of corners) {
    for (const b of corners) neighbours.set(a, (neighbours.get(a) ?? new Set()).add(b));
  }
}
const queue = [...places.keys()].filter((key) => {
  const [i] = places.get(key);
  return points[i][1] < 0.46 && armPull(i) > 0.99;
});
const reached = new Set(queue);
while (queue.length) {
  for (const next of neighbours.get(queue.pop()) ?? []) {
    const [i] = places.get(next);
    if (reached.has(next) || points[i][1] >= HEM || armPull(i) < 0.5) continue;
    reached.add(next);
    queue.push(next);
  }
}
for (const key of reached) for (const i of places.get(key)) sleeve[i] = true;
points.forEach((_, i) => {
  if (isLoose(i)) sleeve[i] = true;
});

// ---------- pesos

/** O paletó solta o braço aos poucos, da axila para baixo; a manga fica toda com ele. */
function repull(i, asSleeve) {
  const [, y] = points[i];
  const arm = armPull(i);
  const upper = names.indexOf(points[i][0] > 0 ? 'bracoE' : 'bracoD');
  const torso = names.indexOf('tronco');
  const shoulder = ease(y, ARMPIT - 0.03, SHOULDER);
  const wanted = asSleeve ? 1 + (arm - 1) * shoulder : arm * shoulder;
  if (isLoose(i) || (asSleeve && arm > 0.99)) return [bones[i], pulls[i]];
  return [
    [torso, upper, 0, 0],
    [1 - wanted, wanted, 0, 0],
  ];
}
const old = points.map((_, i) => (armPull(i) > 0 ? repull(i, sleeve[i]) : [bones[i], pulls[i]]));

// ---------- o corte

const copies = new Map();
function copy(i, asSleeve, map = maps[i], normal = normals[i], tag = '') {
  const key = `${i} ${asSleeve} ${tag}`;
  if (!copies.has(key)) {
    const [joints, weights] = tag ? old[i] : repull(i, asSleeve);
    points.push(points[i]);
    normals.push(normal);
    maps.push(map);
    bones.push(joints);
    pulls.push(weights);
    old.push([joints, weights]);
    sleeve.push(asSleeve);
    copies.set(key, points.length - 1);
  }
  return copies.get(key);
}
const whole = [];
let split = 0;
for (let t = 0; t < triangles.length; t += 3) {
  const corners = triangles.slice(t, t + 3);
  const mine = corners.filter((i) => sleeve[i]).length;
  const low = Math.min(...corners.map((i) => points[i][1])) < ARMPIT;
  if (mine === 0 || mine === 3 || !low || corners.some(isLoose)) {
    whole.push(corners);
    continue;
  }
  split++;
  // o triângulo fica com um lado só: o que tem mais pontos dele, sem esticar a manga até o paletó
  const far = corners.some((i) => !sleeve[i] && besideSleeve(i).gap > 0.03);
  const side = mine === 2 && !far;
  whole.push(corners.map((i) => (sleeve[i] === side ? i : copy(i, side))));
}

// retalho que sobrou sem ligação com a manga é do paletó: com o braço erguido, ele ficaria voando
const linked = new Map();
const islandOf = (key) => {
  while (linked.get(key) !== key) key = linked.get(key);
  return key;
};
const isSleeve = (corners) => corners.every((i) => sleeve[i] && !isLoose(i));
for (const keys of whole.filter(isSleeve).map((corners) => corners.map(keyOf))) {
  for (const key of keys) if (!linked.has(key)) linked.set(key, key);
  for (const key of keys) linked.set(islandOf(key), islandOf(keys[0]));
}
const islands = new Map();
whole.forEach((corners, at) => {
  if (!isSleeve(corners)) return;
  const island = islandOf(keyOf(corners[0]));
  islands.set(island, [...(islands.get(island) ?? []), at]);
});
let scraps = 0;
for (const island of islands.values()) {
  if (island.length >= SCRAP) continue;
  scraps++;
  for (const at of island) whole[at] = whole[at].map((i) => copy(i, false));
}

// as beiradas que o corte abriu
const spot = (i) => `${keyOf(i)} ${points[i][1] < ARMPIT ? sleeve[i] : ''}`;
const edges = new Map();
for (const corners of whole) {
  corners.forEach((a, k) => {
    const b = corners[(k + 1) % 3];
    edges.set(`${spot(a)}|${spot(b)}`, [a, b]);
  });
}
const before = new Set();
for (let t = 0; t < triangles.length; t += 3) {
  const corners = triangles.slice(t, t + 3).map(keyOf);
  corners.forEach((a, k) => before.add(`${a}|${corners[(k + 1) % 3]}`));
}
const next = new Map();
for (const [key, [a, b]] of edges) {
  const [from, to] = key.split('|');
  const wasOpen = !before.has(`${keyOf(b)}|${keyOf(a)}`);
  if (!edges.has(`${to}|${from}`) && !wasOpen) next.set(to, { to: from, a: b });
}
let holes = 0;
while (next.size) {
  const [start] = next.keys();
  const loop = [];
  for (let at = start; next.has(at);) {
    const step = next.get(at);
    next.delete(at);
    loop.push(step.a);
    at = step.to;
  }
  if (loop.length < 3) continue;
  holes++;
  // a tampa usa um ponto só da pintura, o do pano, e olha para fora do buraco
  const middle = [0, 1, 2].map((k) => loop.reduce((sum, i) => sum + points[i][k], 0) / loop.length);
  const normal = [0, 0, 0];
  loop.forEach((i, k) => {
    const [p, q] = [points[i], points[loop[(k + 1) % loop.length]]];
    for (let c = 0; c < 3; c++) {
      const [u, v] = [(c + 1) % 3, (c + 2) % 3];
      normal[c] +=
        (p[u] - middle[u]) * (q[v] - middle[v]) - (p[v] - middle[v]) * (q[u] - middle[u]);
    }
  });
  const size = Math.hypot(...normal) || 1;
  const facing = normal.map((value) => value / size);
  const cloth = CLOTH();
  const rim = loop.map((i) => copy(i, sleeve[i], cloth, facing, `tampa${holes}`));
  const center = copy(loop[0], sleeve[loop[0]], cloth, facing, `meio${holes}`);
  points[center] = middle;
  rim.forEach((i, k) => whole.push([i, rim[(k + 1) % rim.length], center]));
}

/** O marrom do meio das costas: o centro de um triângulo, longe das emendas da pintura. */
function CLOTH() {
  const middleOf = (list, corners) =>
    list[corners[0]].map((_, k) => corners.reduce((sum, i) => sum + list[i][k], 0) / 3);
  const away = (corners) => {
    const [x, y, z] = middleOf(points, corners);
    return Math.hypot(x - 0.02, y - 0.62) + (z < -0.1 ? 0 : 1);
  };
  const back = whole.slice(0, triangles.length / 3);
  return middleOf(
    maps,
    back.reduce((best, each) => (away(each) < away(best) ? each : best)),
  );
}

// ---------- de volta ao arquivo

const put = (name, list, Kind, normalized = false) => {
  const accessor = primitive.getAttribute(name).clone();
  primitive.setAttribute(name, accessor.setArray(Kind.from(list.flat())).setNormalized(normalized));
};
put('POSITION', points, Float32Array);
put('NORMAL', normals, Float32Array);
put('TEXCOORD_0', maps, Float32Array);
put(
  'JOINTS_0',
  old.map(([joints]) => joints),
  Uint8Array,
);
put(
  'WEIGHTS_0',
  old.map(([, weights]) => weights),
  Float32Array,
);
primitive.setIndices(primitive.getIndices().clone().setArray(Uint16Array.from(whole.flat())));
primitive.setExtras({ levels: [[0, whole.length * 3]] });
for (const accessor of document.getRoot().listAccessors()) {
  if (accessor.listParents().length <= 1) accessor.dispose();
}
await io.write(output, document);
console.log(
  `divididos: ${split}, retalhos: ${scraps}, tampas: ${holes}, triângulos: ${whole.length}`,
);
