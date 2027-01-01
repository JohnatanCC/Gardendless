import {
  BackSide,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU } from '@/core/math';
import { bare } from '../render/cartoonMesh';
import type { SceneryBuilder } from './types';

/** Céu com sol de desenho e raios que giram devagar. */
export const sky: SceneryBuilder = ({ time }) => {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { uTime: time },
    vertexShader: `
      varying vec3 vDirection;
      void main(){ vDirection = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `
      varying vec3 vDirection; uniform float uTime;
      void main(){
        vec3 n = normalize(vDirection); float h = clamp(n.y, 0., 1.);
        vec3 c = mix(vec3(.93, .985, .86), vec3(.60, .89, .93), smoothstep(0., .24, h));
        c = mix(c, vec3(.23, .68, .87), smoothstep(.2, .75, h));
        vec3 s = normalize(vec3(-.085, .192, -1.)); float a = acos(clamp(dot(n, s), -1., 1.));
        vec3 u = normalize(cross(vec3(0, 1, 0), s)), v = cross(s, u);
        float ray = step(.5, fract(atan(dot(n, v), dot(n, u)) * 9. / 6.28318 + uTime * .012));
        c = mix(c, vec3(1., .98, .80), ray * .20 * (1. - smoothstep(.10, .62, a)));
        c = mix(c, vec3(1., .97, .74), .45 * (1. - smoothstep(.150, .153, a)));
        c = mix(c, vec3(1., .93, .55), .75 * (1. - smoothstep(.112, .115, a)));
        c = mix(c, vec3(1., .985, .80), 1. - smoothstep(.078, .081, a));
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const object = new Mesh(new SphereGeometry(100, 32, 24), material);
  object.renderOrder = -5;
  return { object };
};

interface CloudOptions {
  count?: number;
  size?: readonly [number, number];
  height?: readonly [number, number];
  depth?: number;
  /** Ao passar daqui, a nuvem volta pelo outro lado. */
  limit?: number;
}

/** Nuvens fofas que atravessam o céu. */
export const clouds =
  ({
    count = 9,
    size: sizes = [0.85, 1.5],
    height = [10, 25],
    depth = -61,
    limit = 74,
  }: CloudOptions = {}): SceneryBuilder =>
  ({ random }) => {
    const material = new ShaderMaterial({
      vertexShader: `
        varying vec3 vN;
        void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        varying vec3 vN;
        void main(){
          float l = dot(normalize(vN), normalize(vec3(-.45, .75, .5)));
          vec3 c = l > .18 ? vec3(1.) : (l > -.22 ? vec3(.86, .955, .965) : vec3(.74, .895, .93));
          gl_FragColor = vec4(pow(c, vec3(2.2)), 1.);
          #include <colorspace_fragment>
        }`,
    });
    const object = new Group();
    for (let i = 0; i < count; i++) {
      const balls = 4 + (i % 4);
      const width = random.range(3.2, 5.6);
      const parts = Array.from({ length: balls }, (_, k) => {
        const along = (k / (balls - 1)) * 2 - 1;
        const radius = (1.75 - 1.05 * Math.abs(along) ** 1.4) * random.range(0.85, 1.12);
        return bare(new IcosahedronGeometry(1, 4))
          .scale(radius * 1.22, radius, radius)
          .translate(
            along * width,
            radius * 0.52 + random.range(-0.1, 0.12),
            random.range(-0.4, 0.4),
          );
      });
      const cloud = new Mesh(mergeGeometries(parts), material);
      const size = random.range(...sizes);
      cloud.scale.set(size, size * 0.82, size);
      cloud.position.set(
        limit * (-0.84 + (i * 1.89) / count + random.range(-0.04, 0.04)),
        random.range(...height),
        depth + random.range(-5, 5),
      );
      object.add(cloud);
    }
    return {
      object,
      update({ dt }) {
        for (const cloud of object.children) {
          cloud.position.x += dt * limit * 0.0038;
          if (cloud.position.x > limit) cloud.position.x = -limit;
        }
      },
    };
  };

export interface Hill {
  x: number;
  z: number;
  radius: number;
  height: number;
  color: string;
  /** Cor do lado iluminado. Sem ela, a mesma cor com sol. */
  light?: string;
  /** Achatamento na profundidade. */
  depth: number;
}

/** Morros ao fundo. Quanto mais longe, mais clara deve ser a cor. */
export const hills =
  (list: readonly Hill[]): SceneryBuilder =>
  () => {
    const object = new Group();
    const dome = new SphereGeometry(1, 48, 20, 0, TAU, 0, Math.PI / 2);
    for (const { x, z, radius, height, color, light, depth } of list) {
      const base = new Color(color);
      const material = new ShaderMaterial({
        uniforms: {
          uShade: { value: base },
          uLight: {
            value: light ? new Color(light) : base.clone().lerp(new Color('#fbffdf'), 0.42),
          },
        },
        vertexShader: `
          varying vec3 vN, vP;
          void main(){ vN = normalize(mat3(modelMatrix) * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `
          uniform vec3 uShade, uLight; varying vec3 vN, vP;
          void main(){
            float l = dot(normalize(vN), normalize(vec3(-.6, .72, .2))) + .035 * sin(vP.x * 26. + vP.z * 9.);
            gl_FragColor = vec4(mix(uShade, uLight, step(.62, l) * .55 + step(.86, l) * .45), 1.);
            #include <colorspace_fragment>
          }`,
      });
      const hill = new Mesh(dome, material);
      hill.scale.set(radius, height, radius * depth);
      hill.position.set(x, -1.2, z);
      object.add(hill);
    }
    return { object };
  };
