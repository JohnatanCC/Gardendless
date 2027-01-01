import {
  BackSide,
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
  type Material,
  type Matrix4,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp, keyframes, TAU } from '@/core/math';
import type { Random } from '@/core/random';
import { bare, cartoonInstances, cartoonMesh, placed } from '../render/cartoonMesh';
import { INK, THIN_INK } from '../render/ink';
import { toon } from '../render/toon';
import type { SceneryBuilder } from './types';

type Point = readonly [x: number, y: number, z: number];

const UP = new Vector3(0, 1, 0);
const GHOST = new MeshBasicMaterial({ color: '#b9ffd9' });

/** Junta peças simples em um grupo, cada uma com o seu contorno. */
export function builder(object: Group) {
  return (
    geometry: BufferGeometry,
    color: string,
    at: Point = [0, 0, 0],
    { ink = INK, glow = '#000000' }: { ink?: Material | null; glow?: string } = {},
  ) => {
    const mesh = cartoonMesh(geometry, toon({ color, emissive: glow }), { ink });
    mesh.position.set(...at);
    object.add(mesh);
    return mesh;
  };
}

/** Noite de desenho: lua enorme com crateras, auréola em degraus e estrelas que piscam. */
export const nightSky: SceneryBuilder = ({ time }) => {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { uTime: time },
    vertexShader: `
      varying vec3 vDirection;
      void main(){ vDirection = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `
      varying vec3 vDirection; uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float spot(vec2 p, vec2 c, float r){ return 1. - step(r, length(p - c)); }
      void main(){
        vec3 n = normalize(vDirection); float h = clamp(n.y, 0., 1.);
        vec3 c = mix(vec3(.56, .40, .66), vec3(.31, .25, .56), smoothstep(0., .16, h));
        c = mix(c, vec3(.11, .11, .32), smoothstep(.12, .6, h));
        vec2 grid = vec2(atan(n.x, -n.z), n.y) * 26.;
        vec2 cell = floor(grid); float seed = hash(cell);
        vec2 middle = vec2(.3 + .4 * hash(cell + 3.), .3 + .4 * hash(cell + 7.));
        float size = .05 + .07 * hash(cell + 11.);
        float shine = .6 + .4 * sin(uTime * (1. + 2. * seed) + seed * 40.);
        c += step(.72, seed) * (1. - smoothstep(size * .6, size, length(fract(grid) - middle))) * shine * smoothstep(.06, .3, h) * vec3(1., .95, .8);
        vec3 m = normalize(vec3(-.21, .215, -1.)); float a = acos(clamp(dot(n, m), -1., 1.));
        vec3 u = normalize(cross(m, vec3(0, 1, 0))), v = cross(u, m);
        c = mix(c, vec3(.86, .82, .95), .13 * (1. - step(.27, a)) + .17 * (1. - step(.195, a)));
        vec2 p = vec2(dot(n, u), dot(n, v)) / .125;
        vec3 moon = mix(vec3(1., .97, .80), vec3(.93, .86, .68), step(.0, length(p - vec2(-.22, .22)) - .86));
        float crater = max(max(spot(p, vec2(.30, .28), .21), spot(p, vec2(-.34, -.12), .15)), max(spot(p, vec2(.12, -.44), .18), spot(p, vec2(-.16, .52), .1)));
        moon = mix(moon, vec3(.87, .79, .62), crater);
        c = mix(c, moon, 1. - smoothstep(.985, 1.005, length(p) + step(.5, a) * 9.));
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const object = new Mesh(new SphereGeometry(100, 32, 24), material);
  object.renderOrder = -5;
  return {
    object,
    tap(at, world) {
      if (at.y > 0) world.sound('owl');
    },
  };
};

/** Névoa baixa que passa entre as covas. Cada altura é uma faixa em pé. */
export const mist =
  (layers: readonly { z: number; height: number; strength: number }[]): SceneryBuilder =>
  ({ time }) => {
    const object = new Group();
    layers.forEach(({ z, height, strength }, i) => {
      const material = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: time, uStrength: { value: strength }, uPhase: { value: i * 7.3 } },
        vertexShader: `
          varying vec2 vUv;
          void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `
          varying vec2 vUv; uniform float uTime, uStrength, uPhase;
          void main(){
            float x = vUv.x * 34. + uPhase + uTime * .35;
            float top = .46 + .17 * sin(x * .9) + .11 * sin(x * 2.1 + 1.3 - uTime * .2) + .05 * sin(x * 4.7);
            float a = (1. - smoothstep(top - .05, top, vUv.y)) * .55 + (1. - smoothstep(top * .55, top * .55 + .05, vUv.y)) * .45;
            a *= smoothstep(0., .12, vUv.x) * (1. - smoothstep(.88, 1., vUv.x)) * smoothstep(.02, .32, vUv.y) * uStrength;
            gl_FragColor = vec4(pow(vec3(.72, .70, .93), vec3(2.2)), a);
            #include <colorspace_fragment>
          }`,
      });
      const band = new Mesh(new PlaneGeometry(34, height), material);
      band.position.set(0, height / 2 - 0.06, z);
      band.renderOrder = 3 + i;
      object.add(band);
    });
    return { object };
  };

/** O canteiro de terra revirada de onde o zumbi sai. */
export const graveMound: SceneryBuilder = ({ random }) => {
  const object = new Group();
  const ring = (radius: number, color: string, y: number) => {
    const disc = new Mesh(
      new CircleGeometry(radius, 40).rotateX(-Math.PI / 2).scale(1.25, 1, 1),
      toon({ color }),
    );
    disc.position.y = y;
    object.add(disc);
  };
  ring(0.98, '#54405f', 0.004);
  ring(0.74, '#3d2c49', 0.01);
  const clods: Matrix4[] = [];
  const colors: Color[] = [];
  const palette = ['#6a5074', '#58425f', '#7b5f80'].map((color) => new Color(color));
  for (let i = 0; i < 46; i++) {
    const angle = (i / 46) * TAU + random.range(-0.05, 0.05);
    const reach = random.range(0.86, 1.06);
    clods.push(
      placed(Math.cos(angle) * reach * 1.25, 0.02, Math.sin(angle) * reach, {
        rotateY: random.range(0, TAU),
        scale: random.range(0.07, 0.15),
        scaleY: random.range(0.05, 0.1),
      }),
    );
    colors.push(random.pick(palette));
  }
  object.add(
    cartoonInstances(bare(new IcosahedronGeometry(1, 1)), toon(), clods, { colors, ink: THIN_INK }),
  );
  return { object };
};

/** Capim ralo e seco, em tufos. */
export const dryGrass: SceneryBuilder = ({ random, lowDetail }) => {
  const blade = (lean: number, height: number) =>
    bare(new ConeGeometry(0.16, height, 4).translate(0, height / 2, 0)).rotateZ(lean);
  const tuft = mergeGeometries([blade(0, 1), blade(0.42, 0.8), blade(-0.38, 0.75)]);
  const matrices: Matrix4[] = [];
  const colors: Color[] = [];
  const palette = ['#5d7f74', '#4c6b6c', '#7b8f72'].map((color) => new Color(color));
  for (let i = 0; i < (lowDetail ? 260 : 620); i++) {
    const [x, z] = [random.range(-9, 9), random.range(-5.5, 3)];
    if (Math.hypot(x / 1.3, z) < 1.15) continue;
    matrices.push(
      placed(x, -0.03, z, { rotateY: random.range(0, TAU), scale: random.range(0.1, 0.24) }),
    );
    colors.push(random.pick(palette));
  }
  return { object: cartoonInstances(tuft, toon(), matrices, { colors, ink: null }) };
};

/** Grade de ferro com lanças. */
export const ironFence =
  ({ z, halfWidth }: { z: number; halfWidth: number }): SceneryBuilder =>
  ({ random }) => {
    const spear = mergeGeometries([
      bare(new CylinderGeometry(0.035, 0.035, 1.3, 6).translate(0, 0.65, 0)),
      bare(new ConeGeometry(0.09, 0.26, 6).translate(0, 1.42, 0)),
      bare(new SphereGeometry(0.065, 8, 6).translate(0, 1.28, 0)),
    ]);
    const spears: Matrix4[] = [];
    for (let x = -halfWidth; x <= halfWidth; x += 0.36) {
      spears.push(
        placed(x, -0.03, z, {
          rotateZ: random.range(-0.05, 0.05),
          scaleY: random.range(0.92, 1.06),
        }),
      );
    }
    const iron = toon({ color: '#3a3557' });
    const rail = new BoxGeometry(halfWidth * 2, 0.07, 0.06);
    return {
      object: new Group().add(
        cartoonInstances(spear, iron, spears, { ink: THIN_INK }),
        cartoonInstances(rail, iron, [placed(0, 0.28, z), placed(0, 1.05, z)], { ink: THIN_INK }),
      ),
    };
  };

export interface DeadTree {
  x: number;
  z: number;
  size: number;
  /** Para que lado ela se entorta: -1 a 1. */
  lean: number;
}

/** Galho torto que se divide em outros, cada vez mais finos. */
function limbs(
  from: Vector3,
  way: Vector3,
  length: number,
  radius: number,
  depth: number,
  random: Random,
): BufferGeometry[] {
  const to = from.clone().addScaledVector(way, length);
  const limb = bare(new CylinderGeometry(radius * 0.66, radius, length * 1.06, 8));
  limb
    .applyQuaternion(new Quaternion().setFromUnitVectors(UP, way))
    .translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  const knot = bare(new SphereGeometry(radius * 0.7, 8, 6)).translate(to.x, to.y, to.z);
  const parts = [limb, knot];
  if (!depth) return parts;
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    const turn = way
      .clone()
      .add(
        new Vector3(side * random.range(0.45, 0.95), random.range(0, 0.3), random.range(-0.4, 0.4)),
      )
      .normalize();
    parts.push(
      ...limbs(to, turn, length * random.range(0.62, 0.8), radius * 0.62, depth - 1, random),
    );
  }
  return parts;
}

/** Árvores secas. Um clique sacode e espanta os morcegos que dormiam nela. */
export const deadTrees =
  (list: readonly DeadTree[]): SceneryBuilder =>
  ({ random }) => {
    const object = new Group();
    const bark = toon({ color: '#4b3c5e' });
    const trees = list.map(({ x, z, size, lean }) => {
      const way = new Vector3(lean * 0.25, 1, 0).normalize();
      const wood = mergeGeometries(limbs(new Vector3(), way, 1.35, 0.25, 4, random));
      const tree = cartoonMesh(wood, bark);
      tree.scale.setScalar(size);
      tree.position.set(x, -0.1, z);
      object.add(tree);
      return { tree, shake: 0 };
    });
    const wing = new Shape();
    wing.moveTo(0, 0.05);
    wing.quadraticCurveTo(0.16, 0.2, 0.36, 0.08).quadraticCurveTo(0.27, 0.05, 0.25, -0.05);
    wing.quadraticCurveTo(0.17, 0.02, 0.13, -0.08).quadraticCurveTo(0.07, 0, 0, -0.07).closePath();
    const skin = new MeshBasicMaterial({ color: '#1d1738', side: DoubleSide });
    const wingShape = new ShapeGeometry(wing, 6);
    const body = new SphereGeometry(0.06, 8, 6).scale(1, 1.3, 1);
    const bats = Array.from({ length: 7 }, (_, i) => {
      const wings = [1, -1].map((side) => {
        const mesh = new Mesh(wingShape, skin);
        mesh.scale.x = side;
        return mesh;
      });
      const bat = new Group().add(...wings, new Mesh(body, skin));
      object.add(bat);
      return {
        bat,
        wings,
        phase: i * 1.7,
        reach: random.range(2.6, 5),
        height: random.range(3, 4.6),
      };
    });
    /** 1 = espantados, voando depressa e espalhados. */
    let fright = 0;
    let flight = 0;
    return {
      object,
      tap(at, world) {
        const far = ({ tree }: (typeof trees)[number]) => Math.abs(tree.position.x - at.x);
        trees.reduce((a, b) => (far(b) < far(a) ? b : a)).shake = 1;
        fright = 1;
        world.sound('owl', at);
      },
      update({ dt, time }) {
        fright = damp(fright, 0, 0.5, dt);
        flight += dt * (0.55 + 1.5 * fright);
        for (const item of trees) {
          item.shake = damp(item.shake, 0, 3, dt);
          item.tree.rotation.z =
            Math.sin(time * 0.6) * 0.008 + Math.sin(time * 26) * 0.03 * item.shake;
        }
        for (const { bat, wings, phase, reach, height } of bats) {
          const path = flight + phase;
          const wide = reach * (1 + 0.5 * fright);
          bat.position.set(
            Math.sin(path) * wide - 0.8,
            height + Math.sin(path * 2.3) * 0.5,
            -4.2 + Math.cos(path * 0.8) * 1.6,
          );
          const flap = Math.sin(time * 17 + phase) * 0.8;
          wings[0].rotation.y = flap;
          wings[1].rotation.y = -flap;
          bat.rotation.z = Math.cos(path) * 0.3;
        }
      },
    };
  };

export interface Tombstone {
  x: number;
  z: number;
  size: number;
  shape: 'round' | 'cross' | 'broken';
  turn?: number;
  tilt?: number;
  /** O que está gravado nela. */
  text?: string;
}

export const STONE = ['#8e8fae', '#7d7f9f', '#a09db8'];

function stoneShape(kind: Tombstone['shape']) {
  const shape = new Shape();
  if (kind === 'cross') {
    shape.moveTo(-0.13, 0).lineTo(0.13, 0).lineTo(0.13, 0.62).lineTo(0.4, 0.62);
    shape.lineTo(0.4, 0.88).lineTo(0.13, 0.88).lineTo(0.13, 1.18).lineTo(-0.13, 1.18);
    shape.lineTo(-0.13, 0.88).lineTo(-0.4, 0.88).lineTo(-0.4, 0.62).lineTo(-0.13, 0.62);
  } else if (kind === 'broken') {
    shape.moveTo(-0.36, 0).lineTo(0.36, 0).lineTo(0.36, 0.5).lineTo(0.2, 0.62);
    shape.lineTo(0.08, 0.5).lineTo(-0.1, 0.76).lineTo(-0.22, 0.7).lineTo(-0.36, 0.86);
  } else {
    shape.moveTo(-0.38, 0).lineTo(0.38, 0).lineTo(0.38, 0.62);
    shape.bezierCurveTo(0.38, 1.14, -0.38, 1.14, -0.38, 0.62);
  }
  return shape.closePath();
}

/** Letras gravadas na pedra. */
function engraving(text: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const pen = canvas.getContext('2d')!;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const lines = text.split('\n');
  const size = lines.length > 1 ? 46 : 74;
  pen.font = `900 ${size}px Georgia, serif`;
  lines.forEach((line, i) => {
    const y = 96 + (i - (lines.length - 1) / 2) * size * 1.15;
    pen.fillStyle = '#c3c2dc';
    pen.fillText(line, 130, y + 3, 244);
    pen.fillStyle = '#413d5f';
    pen.fillText(line, 128, y, 244);
  });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const plate = new Mesh(
    new PlaneGeometry(0.66, 0.5),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  plate.position.set(0, 0.52, 0.096);
  return plate;
}

/** Braço de zumbi que sai da terra para reclamar do barulho. */
function createHand() {
  const hand = new Group();
  const part = builder(hand);
  const thin = { ink: THIN_INK };
  part(new CapsuleGeometry(0.075, 0.5, 4, 10), '#7b4a2f', [0, 0.1, 0], thin);
  part(new CapsuleGeometry(0.058, 0.22, 4, 10), '#9fb78a', [0, 0.46, 0], thin);
  part(new SphereGeometry(0.1, 12, 9).scale(1, 1, 0.65), '#9fb78a', [0, 0.66, 0], thin);
  for (let i = 0; i < 4; i++) {
    const finger = part(
      new CapsuleGeometry(0.028, 0.11, 3, 8).translate(0, 0.07, 0),
      '#aec49a',
      [(i - 1.5) * 0.052, 0.71, 0.01],
      thin,
    );
    finger.rotation.set(0.25, 0, (1.5 - i) * 0.17);
  }
  const thumb = part(
    new CapsuleGeometry(0.03, 0.08, 3, 8).translate(0, 0.05, 0),
    '#aec49a',
    [0.09, 0.63, 0.02],
    thin,
  );
  thumb.rotation.z = -0.9;
  hand.visible = false;
  return hand;
}

const HAND = { times: [0, 0.22, 1.5, 1.85], up: [0, 1, 1, 0] };

/** Lápides. Quem bate em uma acorda o morador. */
export const tombstones =
  (list: readonly Tombstone[]): SceneryBuilder =>
  ({ random }) => {
    const object = new Group();
    const stones = list.map(({ x, z, size, shape, turn = 0, tilt = 0, text }, i) => {
      const stone = new Group();
      const part = builder(stone);
      const slab = new ExtrudeGeometry(stoneShape(shape), {
        depth: 0.16,
        bevelEnabled: false,
        curveSegments: 10,
      });
      part(slab.translate(0, 0, -0.08), STONE[i % STONE.length]);
      part(new BoxGeometry(0.96, 0.14, 0.36), '#6f7090', [0, 0.05, 0]);
      for (let k = 0; k < 3; k++) {
        const moss = new SphereGeometry(random.range(0.07, 0.12), 9, 6).scale(1, 0.55, 0.8);
        part(moss, '#5f8a66', [random.range(-0.36, 0.36), 0.13, 0.13], { ink: null });
      }
      if (text) stone.add(engraving(text));
      stone.position.set(x, -0.03, z);
      stone.rotation.set(0, turn, tilt);
      stone.scale.setScalar(size);
      object.add(stone);
      return { stone, tilt, shake: 0 };
    });
    const hand = createHand();
    object.add(hand);
    let handTime = Infinity;
    return {
      object,
      tap(at, world) {
        const far = ({ stone }: (typeof stones)[number]) => stone.position.distanceTo(at);
        const item = stones.reduce((a, b) => (far(b) < far(a) ? b : a));
        item.shake = 1;
        const { x, z } = item.stone.position;
        world.sound('dig', at);
        for (let i = 0; i < (world.calm ? 2 : 8); i++) {
          world.particles.spark({
            position: new Vector3(x + random.range(-0.35, 0.35), random.range(0.1, 0.7), z + 0.25),
            velocity: new Vector3(random.range(-0.1, 0.1), random.range(0.6, 1.3), 0),
            life: random.range(0.8, 1.5),
            size: random.range(0.03, 0.06),
            material: GHOST,
          });
        }
        if (handTime < HAND.times[3]) return;
        handTime = 0;
        hand.position.set(x + (x < 0 ? 0.45 : -0.45) * item.stone.scale.x, 0, z + 0.4);
        world.scheduler.after(0.3, () => world.sound('groan', at));
      },
      update({ dt, time }) {
        for (const item of stones) {
          item.shake = damp(item.shake, 0, 4, dt);
          item.stone.rotation.z = item.tilt + Math.sin(time * 30) * 0.06 * item.shake;
        }
        handTime += dt;
        hand.visible = handTime < HAND.times[3];
        if (!hand.visible) return;
        hand.position.y = -0.85 + 0.72 * keyframes(handTime, HAND.times, HAND.up);
        hand.rotation.z = Math.sin(handTime * 13) * 0.28;
      },
    };
  };

/** O mausoléu: a casa dos zumbis, com uma luz verde que treme lá dentro. */
export const crypt =
  ({ x, z, size }: { x: number; z: number; size: number }): SceneryBuilder =>
  () => {
    const object = new Group();
    const part = builder(object);
    const box = (width: number, height: number, depth: number) =>
      new BoxGeometry(width, height, depth);
    part(box(4.4, 0.24, 3), '#62618a', [0, 0.1, 0]);
    part(box(4, 0.22, 2.7), '#72719a', [0, 0.32, 0]);
    part(box(3.3, 2.1, 2.1), '#7c7ba3', [0, 1.46, -0.15]);
    const roof = new Shape();
    roof.moveTo(-2.05, 0).lineTo(2.05, 0).lineTo(0, 1.05).closePath();
    part(
      new ExtrudeGeometry(roof, { depth: 2.7, bevelEnabled: false }).translate(0, 0, -1.35),
      '#56557d',
      [0, 2.74, 0],
    );
    part(box(4.05, 0.24, 2.6), '#8786ad', [0, 2.62, 0]);
    for (const column of [-1.45, -0.86, 0.86, 1.45]) {
      part(new CylinderGeometry(0.15, 0.18, 2, 14), '#9a98bd', [column, 1.45, 1.05]);
      part(box(0.44, 0.14, 0.44), '#8786ad', [column, 0.5, 1.05], { ink: THIN_INK });
      part(box(0.44, 0.14, 0.44), '#8786ad', [column, 2.44, 1.05], { ink: THIN_INK });
    }
    const arch = (width: number, height: number) => {
      const shape = new Shape();
      shape.moveTo(-width, 0).lineTo(width, 0).lineTo(width, height);
      shape.bezierCurveTo(
        width,
        height + width * 1.3,
        -width,
        height + width * 1.3,
        -width,
        height,
      );
      return new ShapeGeometry(shape.closePath(), 12);
    };
    const flat = (geometry: BufferGeometry, color: string, depth: number) => {
      const material = new MeshBasicMaterial({ color });
      const mesh = new Mesh(geometry, material);
      mesh.position.set(0, 0.43, depth);
      object.add(mesh);
      return material;
    };
    flat(arch(0.62, 1.1), '#2a2547', 0.915);
    const glow = flat(arch(0.5, 1.05), '#63e6a0', 0.925);
    const inner = flat(arch(0.3, 0.9), '#c9ffd6', 0.93);
    // barras tortas: alguém já saiu por aqui
    for (const [bar, tilt] of [
      [-0.3, 0.16],
      [0, -0.05],
      [0.28, -0.2],
    ]) {
      const iron = part(new CylinderGeometry(0.035, 0.035, 1.5, 8), '#2f2b4d', [bar, 1.16, 0.98], {
        ink: null,
      });
      iron.rotation.z = tilt;
    }
    // caveira no alto
    part(new SphereGeometry(0.24, 16, 12).scale(1, 0.95, 0.5), '#d9d6ea', [0, 3.18, 1.36]);
    part(box(0.24, 0.15, 0.16), '#d9d6ea', [0, 2.97, 1.38], { ink: THIN_INK });
    for (const eye of [-0.09, 0.09]) {
      part(new SphereGeometry(0.06, 10, 8).scale(1, 1.15, 0.5), '#2a2547', [eye, 3.17, 1.48], {
        ink: null,
      });
    }
    object.position.set(x, -0.05, z);
    object.scale.setScalar(size);
    const green = new Color('#63e6a0');
    const pale = new Color('#c9ffd6');
    let rage = 0;
    return {
      object,
      tap(at, world) {
        rage = 1;
        world.sound('soul', at);
      },
      update({ dt, time }) {
        rage = damp(rage, 0, 1.2, dt);
        const flicker = 0.8 + 0.1 * Math.sin(time * 7) + 0.07 * Math.sin(time * 17.3);
        const power = flicker + rage * (0.6 + 0.4 * Math.sin(time * 30));
        glow.color.copy(green).multiplyScalar(power);
        inner.color.copy(pale).multiplyScalar(power);
      },
    };
  };

/** Abóboras de lanterna: o clique apaga e acende. */
export const pumpkins =
  (list: readonly { x: number; z: number; size: number; turn: number }[]): SceneryBuilder =>
  ({ random }) => {
    const object = new Group();
    const lobes = Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * TAU;
      return bare(new SphereGeometry(0.24, 12, 10))
        .scale(1, 1.15, 1)
        .translate(Math.cos(angle) * 0.17, 0.25, Math.sin(angle) * 0.17);
    });
    const skin = mergeGeometries(lobes);
    const face = new Shape();
    face.moveTo(-0.2, 0.36).lineTo(-0.07, 0.3).lineTo(-0.19, 0.27).closePath();
    const other = new Shape();
    other.moveTo(0.2, 0.36).lineTo(0.07, 0.3).lineTo(0.19, 0.27).closePath();
    const mouth = new Shape();
    mouth.moveTo(-0.22, 0.2).lineTo(-0.12, 0.17).lineTo(-0.08, 0.2).lineTo(0, 0.15);
    mouth
      .lineTo(0.08, 0.2)
      .lineTo(0.12, 0.17)
      .lineTo(0.22, 0.2)
      .lineTo(0.1, 0.08)
      .lineTo(0.03, 0.11);
    mouth.lineTo(-0.05, 0.07).closePath();
    const smile = new ShapeGeometry([face, other, mouth]);
    // o rosto acompanha a barriga da abóbora
    const points = smile.attributes.position;
    for (let i = 0; i < points.count; i++) {
      points.setZ(i, 0.432 - points.getX(i) ** 2 * 1.3 - (points.getY(i) - 0.25) ** 2 * 0.9);
    }
    const lanterns = list.map(({ x, z, size, turn }) => {
      const pumpkin = new Group();
      const part = builder(pumpkin);
      part(skin.clone(), '#ef7f2e');
      part(new CylinderGeometry(0.03, 0.055, 0.16, 8), '#5f8a4a', [0, 0.55, 0], { ink: THIN_INK });
      const light = new MeshBasicMaterial({ side: DoubleSide });
      pumpkin.add(new Mesh(smile, light));
      pumpkin.position.set(x, -0.02, z);
      pumpkin.rotation.y = turn;
      pumpkin.scale.setScalar(size);
      object.add(pumpkin);
      return { pumpkin, light, on: true, hop: 0, phase: random.range(0, 9) };
    });
    return {
      object,
      tap(at, world) {
        const far = ({ pumpkin }: (typeof lanterns)[number]) => pumpkin.position.distanceTo(at);
        const lantern = lanterns.reduce((a, b) => (far(b) < far(a) ? b : a));
        lantern.on = !lantern.on;
        lantern.hop = 1;
        world.sound('pop', at);
      },
      update({ dt, time }) {
        for (const lantern of lanterns) {
          const { pumpkin, light, on, phase } = lantern;
          lantern.hop = Math.max(0, lantern.hop - dt * 3);
          pumpkin.position.y = -0.02 + Math.sin(lantern.hop * Math.PI) * 0.16;
          const power = on ? 0.9 + 0.12 * Math.sin(time * 9 + phase) : 0.12;
          light.color.set('#ffdf5e').multiplyScalar(power);
        }
      },
    };
  };

/** Olhos que espiam do escuro e piscam. */
export const peekingEyes =
  (list: readonly Point[]): SceneryBuilder =>
  ({ random }) => {
    const object = new Group();
    const shape = new SphereGeometry(0.06, 10, 8).scale(1, 1.25, 0.4);
    const yellow = new MeshBasicMaterial({ color: '#ffe45c' });
    const pairs = list.map((at) => {
      const pair = new Group();
      for (const side of [-0.09, 0.09]) {
        const eye = new Mesh(shape, yellow);
        eye.position.x = side;
        pair.add(eye);
      }
      pair.position.set(...at);
      object.add(pair);
      return { pair, every: random.range(2.6, 5), phase: random.range(0, 5) };
    });
    return {
      object,
      update({ time }) {
        for (const { pair, every, phase } of pairs) {
          const moment = (time + phase) % every;
          pair.scale.y = moment < 0.16 ? 0.08 : 1;
          pair.visible = (time * 0.13 + phase) % 1 < 0.72;
        }
      },
    };
  };

/** Vaga-lumes, ou pólen, conforme a cor. */
export const fireflies =
  ({ color, count }: { color: string; count: number }): SceneryBuilder =>
  ({ random }) => {
    const object = new Group();
    const light = new MeshBasicMaterial({ color });
    const dot = new SphereGeometry(0.028, 8, 6);
    const list = Array.from({ length: count }, () => {
      const mesh = new Mesh(dot, light);
      object.add(mesh);
      const home = new Vector3(
        random.range(-4.5, 4.5),
        random.range(0.4, 2.4),
        random.range(-3.2, 1),
      );
      return { mesh, home, phase: random.range(0, 20) };
    });
    return {
      object,
      update({ time }) {
        for (const { mesh, home, phase } of list) {
          const path = time * 0.5 + phase;
          mesh.position.set(
            home.x + Math.sin(path) * 0.7,
            home.y + Math.sin(path * 1.9) * 0.25,
            home.z + Math.cos(path * 1.3) * 0.4,
          );
          mesh.scale.setScalar(Math.max(0.05, 0.5 + 0.7 * Math.sin(time * 2.2 + phase)));
        }
      },
    };
  };
