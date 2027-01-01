import {
  Color,
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type Camera,
  type Material,
} from 'three';
import { lerp, smoothstep } from '@/core/math';
import { seedFrom } from '@/core/random';
import { SUN_LIFE } from '@/domain/battle/Battle';
import type { SunDrop } from '@/domain/battle/types';
import { cellCenter } from '@/domain/grid';
import type { Grid } from '@/domain/types';
import {
  glowTexture,
  HALO_SIZE,
  RAYS_SIZE,
  raysTexture,
  SUN_COLOR,
  SUN_EDGE,
} from '../effects/sunBall';
import type { Frame } from '../frame';

const SKY_HEIGHT = 5.5;
const SKY_TIME = 3;
const HOP_TIME = 0.7;
export const SUN_FLIGHT = 0.48;
/** Raio da bola. */
const SIZE = 0.26;
/** Bem mais do que cabe no gramado de uma vez. */
const MOST = 128;

const edge = new Color(SUN_EDGE).getRGB({ r: 0, g: 0, b: 0 }, 'srgb');

/**
 * O mesmo sol que o Girassol dá no jardim (`sunBall.ts`), com luz, raios e contorno, desenhado num quadrado só de
 * frente para a câmera. Assim todos os sóis do gramado saem numa chamada de desenho, com dois triângulos cada.
 */
const createSunMaterial = () =>
  new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uGlow: { value: glowTexture() },
      uRays: { value: raysTexture() },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `
      attribute vec4 place; attribute vec2 look;
      varying vec2 vAt, vLook;
      void main(){
        vAt = position.xy * ${HALO_SIZE.toFixed(1)}; vLook = look;
        vec4 m = modelViewMatrix * vec4(place.xyz, 1.);
        m.xy += vAt * place.w;
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `
      uniform float uTime; uniform sampler2D uGlow, uRays;
      varying vec2 vAt, vLook;
      ${SUN_COLOR}
      vec4 over(vec4 under, vec3 color, float alpha){
        return vec4(color * alpha, alpha) + under * (1. - alpha);
      }
      void main(){
        float time = uTime + vLook.y, r = length(vAt), soft = fwidth(r);
        vec4 glow = sRGBTransferOETF(texture2D(uGlow, vAt / ${HALO_SIZE.toFixed(1)} + .5));
        float s = sin(time * 1.4), c = cos(time * 1.4);
        vec2 turned = mat2(c, -s, s, c) * vAt / ${RAYS_SIZE.toFixed(1)};
        vec4 rays = sRGBTransferOETF(texture2D(uRays, turned + .5));
        rays.a *= step(max(abs(turned.x), abs(turned.y)), .5);
        vec4 sun = over(over(vec4(0.), glow.rgb, glow.a), rays.rgb, rays.a);
        sun = over(sun, vec3(${[edge.r, edge.g, edge.b].map((v) => v.toFixed(3)).join()}),
          1. - smoothstep(1.1 - soft, 1.1 + soft, r));
        float depth = sqrt(max(0., 1. - r * r));
        sun = over(sun, sunColor(vec3(vAt, depth), depth, time), 1. - smoothstep(1. - soft, 1. + soft, r));
        gl_FragColor = sun * vLook.x;
      }`,
  });

interface Sun {
  readonly drop: SunDrop;
  readonly spot: Vector3;
  /** Cada um cai um pouco para um lado, para dois não ficarem um em cima do outro. */
  readonly side: number;
  /** Para não pulsarem todos juntos. */
  readonly phase: number;
  age: number;
}

interface Flight {
  readonly sun: Sun;
  readonly from: Vector3;
  readonly to: Vector3;
  clock: number;
}

/** Um ponto da tela, de -1 a 1 em cada eixo. */
interface ScreenPoint {
  x: number;
  y: number;
}

/** Os sóis à espera no gramado e os que voam para o contador. Quais existem vem sempre das regras. */
export class SunField {
  readonly object: Mesh<InstancedBufferGeometry, Material>;
  private readonly waiting = new Map<string, Sun>();
  private flights: Flight[] = [];
  private readonly place = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly look = new InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  private count = 0;

  constructor(
    private readonly grid: Grid,
    private readonly material: Material = createSunMaterial(),
  ) {
    const geometry = new InstancedBufferGeometry();
    const square = new PlaneGeometry();
    geometry.setIndex(square.index);
    geometry.setAttribute('position', square.attributes.position);
    geometry.setAttribute('place', this.place.setUsage(DynamicDrawUsage));
    geometry.setAttribute('look', this.look.setUsage(DynamicDrawUsage));
    this.object = new Mesh(geometry, material);
    this.object.frustumCulled = false;
    // por cima das plantas e dos zumbis, para nunca ficar escondido
    this.object.renderOrder = 20;
    this.object.visible = false;
  }

  /** Onde está um sol que ainda não foi recolhido. */
  spot(dropId: string): Vector3 | undefined {
    return this.waiting.get(dropId)?.spot;
  }

  /** Os que estão a caminho do contador. */
  get flying() {
    return this.flights.map(({ sun }) => sun.spot);
  }

  /** Manda o sol para um ponto da tela, onde fica o contador. */
  collect(dropId: string, goal: ScreenPoint, camera: Camera) {
    const sun = this.waiting.get(dropId);
    if (!sun) return;
    this.waiting.delete(dropId);
    const to = sun.spot.clone().project(camera);
    to.set(goal.x, goal.y, to.z).unproject(camera);
    this.flights.push({ sun, from: sun.spot.clone(), to, clock: 0 });
  }

  update({ dt, time }: Frame, drops: readonly SunDrop[]) {
    this.count = 0;
    const alive = new Set(drops.map(({ id }) => id));
    for (const id of this.waiting.keys()) if (!alive.has(id)) this.waiting.delete(id);
    for (const drop of drops) {
      if (this.flights.some(({ sun }) => sun.drop.id === drop.id)) continue;
      const sun = this.waiting.get(drop.id) ?? this.arrive(drop);
      sun.age += dt;
      this.settle(sun);
      const leaving = smoothstep(sun.age, SUN_LIFE - 1.5, SUN_LIFE);
      const grown = lerp(0.45, 1, smoothstep(sun.age, 0, 0.3));
      const pulse = 1 + 0.05 * Math.sin((time + sun.phase) * 5);
      this.draw(sun, SIZE * grown * pulse, 1 - leaving);
    }
    this.flights = this.flights.filter((flight) => {
      flight.clock += dt;
      const k = Math.min(1, flight.clock / SUN_FLIGHT);
      flight.sun.spot.lerpVectors(flight.from, flight.to, k * k);
      if (k < 1) this.draw(flight.sun, SIZE * (1 - 0.35 * k), 1);
      return k < 1;
    });
    if (this.material instanceof ShaderMaterial) this.material.uniforms.uTime.value = time;
    this.place.needsUpdate = this.look.needsUpdate = true;
    this.object.geometry.instanceCount = this.count;
    this.object.visible = this.count > 0;
  }

  private arrive(drop: SunDrop) {
    const chance = (seedFrom(drop.id) % 100) / 100;
    const sun = {
      drop,
      spot: new Vector3(),
      side: (chance - 0.5) * 0.9,
      phase: chance * 7,
      age: 0,
    };
    this.waiting.set(drop.id, sun);
    return sun;
  }

  /** O do céu desce devagar; o da planta pula para a frente dela. */
  private settle({ drop, spot, side, age }: Sun) {
    const { x, z } = cellCenter(this.grid, drop.cell);
    if (drop.from === 'sky') {
      const k = Math.min(1, age / SKY_TIME);
      spot.set(x + side, 0.3 + SKY_HEIGHT * (1 - k), z);
      return;
    }
    const k = Math.min(1, age / HOP_TIME);
    spot.set(x + side * k, 0.7 - 0.45 * k + 1.1 * Math.sin(k * Math.PI), z + 0.45 * k);
  }

  private draw({ spot, phase }: Sun, size: number, alpha: number) {
    if (this.count === MOST) return;
    this.place.setXYZW(this.count, spot.x, spot.y, spot.z, size);
    this.look.setXY(this.count, alpha, phase);
    this.count++;
  }
}
