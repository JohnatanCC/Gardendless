import {
  CatmullRomCurve3,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
  type Matrix4,
} from 'three';
import { bare, cartoonInstances, placed } from '../render/cartoonMesh';
import { createInk } from '../render/ink';
import { toon } from '../render/toon';
import type { SceneryBuilder } from './types';

type Color3 = readonly [red: number, green: number, blue: number];

interface PaintedSkyOptions {
  z: number;
  /** Onde o céu começa a fechar e onde já virou tempestade. */
  dusk: readonly [from: number, to: number];
  /** As cores do dia, embaixo e no alto. */
  day: readonly [low: Color3, high: Color3];
}

const vec3 = (color: Color3) => `vec3(${color.map((part) => part.toFixed(3)).join()})`;

/** Céu pintado, bem de frente: dia à esquerda, roxo de tempestade à direita. */
export const paintedSky =
  ({ z, dusk, day }: PaintedSkyOptions): SceneryBuilder =>
  () => {
    const material = new ShaderMaterial({
      vertexShader: `
        varying vec2 vP;
        void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        varying vec2 vP;
        void main(){
          float up = smoothstep(0., 9., vP.y);
          vec3 day = mix(${vec3(day[0])}, ${vec3(day[1])}, up);
          vec3 storm = mix(vec3(.60, .47, .86), vec3(.27, .17, .53), up);
          float t = smoothstep(${dusk[0].toFixed(2)}, ${dusk[1].toFixed(2)}, vP.x + vP.y * .35);
          gl_FragColor = vec4(pow(mix(day, storm, t), vec3(2.2)), 1.);
          #include <colorspace_fragment>
        }`,
    });
    const object = new Mesh(new PlaneGeometry(90, 60), material);
    object.position.z = z;
    object.renderOrder = -5;
    return { object };
  };

/** Escurece o chão aos poucos, até a cor da névoa. Em `full` já chegou nela. */
export const duskShade =
  ({
    x,
    z,
    full,
  }: {
    x: readonly [number, number];
    z: readonly [number, number];
    full: number;
  }): SceneryBuilder =>
  () => {
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uColor: { value: new Color('#3a2378') } },
      vertexShader: `
        varying float vAlong;
        void main(){ vAlong = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        varying float vAlong; uniform vec3 uColor;
        void main(){
          gl_FragColor = vec4(uColor, smoothstep(0., ${((full - x[0]) / (x[1] - x[0])).toFixed(3)}, vAlong) * .62);
          #include <colorspace_fragment>
        }`,
    });
    const object = new Mesh(
      new PlaneGeometry(x[1] - x[0], z[1] - z[0]).rotateX(-Math.PI / 2),
      material,
    );
    object.position.set((x[0] + x[1]) / 2, 0.012, (z[0] + z[1]) / 2);
    return { object };
  };

interface StormOptions {
  /** Onde a névoa começa em cada altura. O `y` é contado a partir do meio do gramado. */
  edge(y: number): number;
  bottom: number;
  top: number;
  right: number;
  /** Quanto ela recua para mostrar quem está esperando lá dentro. */
  recede: number;
}

/** Camadas da névoa, da mais funda para a mais próxima. */
const LAYERS = [
  { color: '#5f3fa6', inset: 0, radius: 0.72, depth: 0 },
  { color: '#492d88', inset: 0.5, radius: 0.9, depth: 1 },
  { color: '#37206b', inset: 1.25, radius: 1.15, depth: 2.1 },
  { color: '#26154f', inset: 2.5, radius: 1.6, depth: 3.6 },
];

/** Cachinho de fumaça, enrolando para dentro. */
function curl(turns: number) {
  const points = Array.from({ length: 22 }, (_, i) => {
    const k = i / 21;
    const angle = k * turns * Math.PI * 2;
    const reach = 0.62 * (1 - k * 0.82);
    return new Vector3(Math.cos(angle) * reach, Math.sin(angle) * reach, 0);
  });
  return bare(new TubeGeometry(new CatmullRomCurve3(points), 44, 0.13, 8));
}

/** A névoa roxa de onde os zumbis saem. Monta em pé, de frente para a câmera. */
export const storm =
  ({ edge, bottom, top, right, recede }: StormOptions): SceneryBuilder =>
  ({ random, lowDetail, clearing }) => {
    const object = new Group();
    const ink = createInk(0.0036, '#1a0f42');
    const puff = bare(new IcosahedronGeometry(1, lowDetail ? 2 : 3));
    const layers = LAYERS.map(({ color, inset, radius, depth }, k) => {
      const base = new Color(color);
      const matrices: Matrix4[] = [];
      const colors: Color[] = [];
      const step = radius * 0.86;
      for (let y = bottom; y <= top; y += step) {
        // só a borda da camada aparece; o resto fica atrás da camada seguinte
        const until = k === LAYERS.length - 1 ? right : edge(y) + inset + radius * 2.6;
        for (let x = edge(y) + inset + radius; x <= until; x += step * 1.15) {
          matrices.push(
            placed(
              x + random.range(-0.2, 0.2) * radius,
              y + random.range(-0.25, 0.25) * radius,
              depth + random.range(-0.2, 0.2),
              { scale: radius * random.range(0.78, 1.18) },
            ),
          );
          colors.push(base.clone().multiplyScalar(random.range(0.93, 1.07)));
        }
      }
      const look = { colors, ink };
      const layer = cartoonInstances(puff.clone(), toon(), matrices, look);
      object.add(layer);
      return layer;
    });

    const curls: { mesh: Group; spin: number }[] = [];
    for (let y = bottom + 1; y < top; y += 1.7) {
      const spin = random.next() < 0.5 ? 1 : -1;
      const color = LAYERS[curls.length % 3].color;
      const mesh = cartoonInstances(curl(1.45), toon({ color }), [placed(0, 0, 0)], {
        ink,
      });
      mesh.position.set(edge(y) + random.range(0.35, 1.7), y, 6);
      mesh.scale.set(spin, 1, 1).multiplyScalar(random.range(0.75, 1.1));
      object.add(mesh);
      curls.push({ mesh, spin });
    }

    // raio fino, que acende de leve de vez em quando
    const zigzag = [
      [0, 1.5],
      [-0.34, 0.75],
      [-0.06, 0.7],
      [-0.5, -0.2],
      [-0.16, -0.18],
      [-0.72, -1.2],
      [0.12, 0.08],
      [-0.2, 0.06],
      [0.22, 0.95],
      [-0.04, 0.95],
      [0.2, 1.5],
    ];
    const bolt = new Shape();
    zigzag.forEach(([x, y], i) => (i ? bolt.lineTo(x, y) : bolt.moveTo(x, y)));
    const glow = new MeshBasicMaterial({ color: '#ffb8f4', transparent: true, opacity: 0 });
    const lightning = new Mesh(new ShapeGeometry(bolt), glow);
    lightning.position.set(edge(top * 0.55) + 1.6, 5.6, 5.6);
    object.add(lightning);

    return {
      object,
      update({ time }) {
        object.position.x = clearing.value * recede;
        layers.forEach((layer, k) => {
          layer.position.x = Math.sin(time * (0.42 - k * 0.06) + k * 1.9) * 0.13;
          layer.position.y = Math.cos(time * (0.31 - k * 0.04) + k) * 0.15;
        });
        curls.forEach(({ mesh, spin }, i) => {
          mesh.rotation.z = Math.sin(time * 0.5 + i * 1.7) * 0.32 * spin;
        });
        const beat = (time * 0.12) % 1;
        glow.opacity = beat < 0.1 ? Math.sin((beat / 0.1) * Math.PI) * 0.9 : 0;
      },
    };
  };
