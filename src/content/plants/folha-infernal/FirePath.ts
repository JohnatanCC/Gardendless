import {
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { clamp } from '@/core/math';
import { dice } from '@/core/random';
import { gridWidth } from '@/domain/grid';
import type { PlantActor } from '@/engine/actors/PlantActor';
import type { Projectile } from '@/engine/effects/ProjectileSystem';
import type { Frame } from '@/engine/frame';
import { EMBERS, FIRE_COLORS_GLSL, fireUniforms } from './fire';
import { BURN_TIME, TORNADO_SPEED } from './measurements';

/** Distância entre uma labareda e a seguinte, e as duas filas: a de trás é alta e a da frente não tapa os zumbis. */
const GAP = 0.27;
const LINES = [
  { z: -0.24, height: 0.74, width: 0.5 },
  { z: 0.2, height: 0.42, width: 0.36 },
];
const LIGHT = '#ff8a2a';

const flameShape = new PlaneGeometry(1, 1, 1, 4).translate(0, 0.5, 0);
const groundShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);

/** Quanto do fogo existe em um ponto que pegou fogo há `age` segundos: cresce depressa e morre aos poucos. */
const LIFE_GLSL = `
  uniform float uAge, uTime;
  float fireLife(float age) { return smoothstep(0., .22, age) * (1. - smoothstep(uTime - .55, uTime, age)); }`;

const flames = new ShaderMaterial({
  uniforms: { ...fireUniforms(), uAge: { value: 0 }, uTime: { value: BURN_TIME } },
  vertexShader: `
    ${LIFE_GLSL}
    attribute float aBirth, aSeed;
    varying vec2 vPoint; varying float vSeed;
    void main() {
      vSeed = aSeed; vPoint = vec2(uv.x * 2. - 1., uv.y);
      float life = fireLife(uAge - aBirth);
      vec3 p = position * vec3(.5 + .5 * life, life * (.88 + .16 * sin(uAge * 11. + aSeed * 6.)), 1.);
      if (life <= .01) p = vec3(0.);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
    }`,
  fragmentShader: `
    ${FIRE_COLORS_GLSL}
    uniform float uAge;
    varying vec2 vPoint; varying float vSeed;
    void main() {
      float v = vPoint.y, t = uAge * 8. + vSeed * 17.;
      float x = vPoint.x + sin(v * 5. - t) * .24 * v;
      // a gota de fogo: redonda embaixo, fina em cima e com línguas nos lados
      float w = .80 * sqrt(clamp(v * 7., 0., 1.)) * pow(max(0., 1. - v), .8) * (1. + .20 * sin(v * 13. - t * 1.5 + sign(x) * 1.3));
      float d = abs(x) / max(w, 1e-3), a = fwidth(d) + .02;
      if (d > 1.) discard;
      vec3 color = mix(uOrange, uEdge, smoothstep(.84 - a, .84 + a, d));
      color = mix(uYellow, color, smoothstep(.58 - a, .58 + a, d + max(0., v - .42) * 1.4));
      color = mix(uWhite, color, smoothstep(.34 - a, .34 + a, d + max(0., v - .18) * 1.8));
      gl_FragColor = vec4(color, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

const scorch = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    ...fireUniforms(),
    uAge: { value: 0 },
    uTime: { value: BURN_TIME },
    uLength: { value: 1 },
    uSpeed: { value: 1 },
  },
  vertexShader:
    'varying vec2 vPoint; void main() { vPoint = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `
    ${FIRE_COLORS_GLSL}
    ${LIFE_GLSL}
    uniform float uLength, uSpeed;
    varying vec2 vPoint;
    void main() {
      float x = vPoint.x * uLength, y = vPoint.y * 2. - 1.;
      float life = fireLife(uAge - x / uSpeed);
      float edge = .74 + .10 * sin(x * 6.3) + .08 * sin(x * 14.1 + 2.);
      float ends = smoothstep(0., .25, x) * smoothstep(0., .25, uLength - x);
      float glow = .5 + .5 * sin(x * 9. + sin(y * 7. + uAge * 2.) * 2. + uAge * 3.);
      vec3 color = mix(uEdge * .5, uRed, smoothstep(.35, .95, glow) * .8);
      gl_FragColor = vec4(color, (1. - smoothstep(edge - .18, edge, abs(y))) * life * ends * .72);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** O caminho em chamas que o tornado deixa na fileira. Cada ponto acende quando ele passa e queima por `BURN_TIME`. */
export class FirePath implements Projectile {
  readonly ownerId: string;
  readonly object = new Group();
  private readonly flames: InstancedMesh;
  private readonly length: number;
  private readonly speed: number;
  private readonly start: Vector3;
  private age = 0;
  private nextEmber = 0;

  /** `x` é onde o fogo começa. */
  constructor(
    private readonly owner: PlantActor,
    x: number,
  ) {
    const { world, position } = owner;
    const { grid } = world.map;
    this.ownerId = owner.id;
    this.start = new Vector3(x, 0, position.z);
    this.speed = TORNADO_SPEED * grid.tile;
    this.length = Math.max(GAP, gridWidth(grid) / 2 + 0.3 - x);
    this.object.position.copy(this.start);

    const count = Math.ceil(this.length / GAP);
    const spots = LINES.flatMap((line, l) =>
      Array.from({ length: count }, (_, i) => ({
        ...line,
        x: (i + 0.5 * l + dice.range(0.1, 0.5)) * GAP,
      })),
    ).filter((spot) => !world.pool.contains(x + spot.x, position.z + spot.z));
    const shape = flameShape.clone();
    this.flames = new InstancedMesh(shape, flames, spots.length);
    const place = new Object3D();
    place.rotation.x = -world.lean.angle;
    const births = spots.map((spot, i) => {
      const size = dice.range(0.8, 1.2);
      place.position.set(x + spot.x, 0, position.z + spot.z + dice.range(-0.07, 0.07));
      world.lean.apply(place.position).sub(this.start);
      place.scale.set(spot.width * size * (i % 2 ? 1 : -1), spot.height * size, 1);
      place.updateMatrix();
      this.flames.setMatrixAt(i, place.matrix);
      return spot.x / this.speed;
    });
    shape.setAttribute('aBirth', new InstancedBufferAttribute(new Float32Array(births), 1));
    shape.setAttribute(
      'aSeed',
      new InstancedBufferAttribute(new Float32Array(spots.map(() => dice.next())), 1),
    );
    this.flames.frustumCulled = false;
    this.flames.onBeforeRender = () => this.feed(flames);

    const ground = new Mesh(groundShape, scorch);
    ground.position.y = 0.02;
    ground.scale.set(this.length, 1, 0.95 * grid.tile * 0.8);
    ground.visible = !world.pool.contains(x + this.length / 2, position.z);
    ground.onBeforeRender = () => {
      scorch.uniforms.uLength.value = this.length;
      scorch.uniforms.uSpeed.value = this.speed;
      this.feed(scorch);
    };
    this.object.add(ground, this.flames);
  }

  update({ dt }: Frame) {
    this.age += dt;
    const { world } = this.owner;
    const front = Math.min(this.length, this.speed * this.age);
    const back = clamp(this.speed * (this.age - BURN_TIME), 0, this.length);
    if (back >= this.length) {
      this.flames.geometry.dispose();
      this.flames.dispose();
      return false;
    }
    const at = (x: number, height: number) =>
      world.lean.apply(new Vector3(this.start.x + x, height, this.start.z));
    for (const k of [0.25, 0.75]) {
      const strength = Math.min(1, (front - back) / 2.5);
      const flicker = 0.9 + 0.1 * Math.sin(this.age * 17 + k * 9);
      world.lights.shine({
        position: at(back + (front - back) * k, 0.5),
        color: LIGHT,
        intensity: 1.6 * strength * flicker,
      });
    }
    this.nextEmber -= dt;
    if (this.nextEmber <= 0) {
      this.nextEmber = world.calm ? 0.3 : 0.05;
      world.particles.spark({
        position: at(dice.range(back, front), dice.range(0.1, 0.5)),
        velocity: new Vector3(dice.range(-0.2, 0.2), dice.range(0.6, 1.5), 0),
        life: dice.range(0.4, 0.9),
        size: dice.range(0.025, 0.06),
        material: dice.pick(EMBERS),
      });
    }
    return true;
  }

  /** O material é um só para todos os caminhos. Cada um conta a idade dele na hora de ser desenhado. */
  private feed(material: ShaderMaterial) {
    material.uniforms.uAge.value = this.age;
    material.uniformsNeedUpdate = true;
  }
}
