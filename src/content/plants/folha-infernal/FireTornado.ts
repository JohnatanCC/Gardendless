import {
  BackSide,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from 'three';
import { clamp, lerp, smoothstep, TAU } from '@/core/math';
import { dice } from '@/core/random';
import { gridWidth } from '@/domain/grid';
import type { PlantActor } from '@/engine/actors/PlantActor';
import { hopOver } from '@/engine/effects/hopOver';
import type { Projectile } from '@/engine/effects/ProjectileSystem';
import type { Frame } from '@/engine/frame';
import { EMBERS, FIRE_COLORS_GLSL, fireUniforms } from './fire';
import { TORNADO_SPEED } from './measurements';

const HEIGHT = 2.05;
/** Tamanho dele ainda preso nas folhas, e segundos até chegar ao tamanho inteiro depois de sair. */
const HELD = 0.42;
const GROW = 0.45;
const FADE = 0.3;
const LIGHT = '#ff9a34';

const funnel = new CylinderGeometry(1, 1, 1, 48, 44, true).translate(0, 0.5, 0);

/** O funil: fino embaixo, largo em cima, torto e girando. `uSwell` afasta cada camada do eixo. */
const VERTEX_GLSL = `
  uniform float uAge, uSwell;
  varying float vTurn, vHigh, vFacing;
  void main() {
    float h = uv.y, turn = uv.x * ${TAU.toFixed(5)};
    float radius = mix(.12, .70, pow(h, 1.15)) * (1. + .13 * sin(h * 26. + turn - uAge * 15.)) * (1. + .04 * sin(turn * 3. + uAge * 9.)) + uSwell;
    vec2 axis = vec2(sin(h * 4.2 - uAge * 6.), cos(h * 3.6 - uAge * 5.)) * .10 * h;
    vec3 p = vec3(sin(turn) * radius + axis.x, h * ${HEIGHT.toFixed(2)} + uSwell * (h * 2. - 1.), cos(turn) * radius * .8 + axis.y);
    vTurn = turn; vHigh = h;
    vec4 view = modelViewMatrix * vec4(p, 1.);
    vec3 n = normalize(normalMatrix * vec3(sin(turn), -.3, cos(turn)));
    vFacing = abs(dot(n, normalize(-view.xyz)));
    gl_Position = projectionMatrix * view;
  }`;
const END_GLSL = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
/** A borda de cima é feita de línguas de fogo. */
const TOP_GLSL = `
  uniform float uAge;
  varying float vTurn, vHigh, vFacing;
  float top() { return .90 + .045 * sin(vTurn * 4. + uAge * 14.) + .03 * sin(vTurn * 7. - uAge * 19.); }`;

const layer = (uSwell: number, fragment: string, side: ShaderMaterial['side']) =>
  new ShaderMaterial({
    side,
    uniforms: { ...fireUniforms(), uAge: { value: 0 }, uSwell: { value: uSwell } },
    vertexShader: VERTEX_GLSL,
    fragmentShader: `${FIRE_COLORS_GLSL}\n${TOP_GLSL}\nvoid main() {\n${fragment}\n${END_GLSL}\n}`,
  });

const LAYERS = [
  // o contorno escuro, como o das plantas
  layer(0.045, 'if (vHigh > top() + .03) discard; gl_FragColor = vec4(uEdge, 1.);', BackSide),
  // o fogo claro de dentro
  layer(
    -0.05,
    `if (vHigh > top() - .04) discard;
     float band = .5 + .5 * sin(vTurn + vHigh * 22. - uAge * 18.);
     vec3 color = mix(uYellow, uWhite, smoothstep(.52, .60, band) * (1. - smoothstep(.3, .8, vHigh)));
     color = mix(color, uOrange, smoothstep(.55, .64, vHigh + .18 * band));
     gl_FragColor = vec4(color, 1.);`,
    DoubleSide,
  ),
  // as faixas que giram por fora
  layer(
    0,
    `if (vHigh > top()) discard;
     float band = sin(vTurn + vHigh * 26. - uAge * 15. + sin(vTurn * 3. + uAge * 7.) * .45);
     float gap = -.25 + .25 * (1. - vHigh), a = fwidth(band) + .02;
     if (band < gap) discard;
     vec3 color = mix(uRed, uOrange, smoothstep(gap + .28 - a, gap + .28 + a, band));
     color = mix(color, uYellow, smoothstep(.90 - a, .90 + a, band));
     color = mix(uEdge, color, smoothstep(gap, gap + .05 + a, band));
     gl_FragColor = vec4(mix(uRed, color, smoothstep(.12, .34, vFacing)), 1.);`,
    DoubleSide,
  ),
];

/** O tornado de fogo. Nasce pequeno entre as folhas, sai com `release` e corre a fileira inteira sem parar em ninguém. */
export class FireTornado implements Projectile {
  readonly ownerId: string;
  readonly object = new Group();
  readonly shadow = 0.5;
  private readonly from: Vector3;
  private readonly end: number;
  private readonly speed: number;
  private age = 0;
  /** Segundos desde que saiu. */
  private loose: number | null = null;
  private isCancelled = false;
  private nextEmber = 0;

  /** `from` é o ponto, a partir do chão, entre as folhas abertas. */
  constructor(
    private readonly owner: PlantActor,
    from: Vector3,
  ) {
    const { world } = owner;
    this.ownerId = owner.id;
    this.from = from;
    this.speed = TORNADO_SPEED * world.map.grid.tile;
    this.end = gridWidth(world.map.grid) / 2 + 0.9;
    for (const material of LAYERS) {
      const mesh = new Mesh(funnel, material);
      mesh.frustumCulled = false;
      mesh.onBeforeRender = () => {
        material.uniforms.uAge.value = this.age;
        material.uniformsNeedUpdate = true;
      };
      this.object.add(mesh);
    }
    this.object.rotation.x = -world.lean.angle;
    this.object.scale.setScalar(1e-3);
  }

  /** Sai das folhas. `x` é onde as regras dizem que ele começa a correr. */
  release(x: number) {
    this.loose = 0;
    this.from.x = x;
  }

  /** A planta parou antes de soltar. */
  cancel() {
    this.isCancelled = true;
  }

  update({ dt }: Frame) {
    this.age += dt;
    const { object, from, owner, age } = this;
    const { world } = owner;
    if (this.loose === null) {
      if (this.isCancelled || world.actor(owner.id) !== owner) return false;
      const size = HELD * smoothstep(age, 0, 0.35);
      object.scale.set(size * 1.25, size * 0.8, size * 1.25);
      object.position.copy(world.lean.apply(from.clone()));
      this.glow(size);
      return true;
    }
    this.loose += dt;
    const k = clamp(this.loose / GROW, 0, 1);
    const x = from.x + this.speed * this.loose;
    const fading = clamp((x - this.end) / (this.speed * FADE), 0, 1);
    const size = lerp(HELD, 1, 1 - (1 - k) ** 3) * (1 - fading);
    const height = from.y * (1 - smoothstep(k, 0, 0.8)) + hopOver(owner, x) * 0.8;
    // inclina para a frente, como quem corre
    object.rotation.z = -0.12 * k;
    object.scale.set(size, size * (1 + 0.12 * Math.sin(k * Math.PI)), size);
    object.position.set(x, height, from.z);
    world.lean.apply(object.position);
    this.glow(size);
    this.shed(dt, size);
    return fading < 1;
  }

  /** As regras avisam quem ele acertou. Ele nunca para, mas responde do mesmo jeito. */
  strike() {
    this.pierce();
  }

  pierce() {
    const { world } = this.owner;
    this.owner.say('hit', {}, this.object.position);
    for (let i = 0; i < (world.calm ? 2 : 8); i++) this.ember(dice.range(0.3, 1.1), 1.6);
  }

  private glow(size: number) {
    const { x, y, z } = this.object.position;
    this.owner.world.lights.shine({
      position: new Vector3(x, y + 0.5 * size, z + 0.4),
      color: LIGHT,
      intensity: 5 * size,
    });
  }

  private shed(dt: number, size: number) {
    this.nextEmber -= dt;
    if (this.nextEmber > 0) return;
    this.nextEmber = this.owner.world.calm ? 0.12 : 0.018;
    this.ember(dice.range(0.1, 1.5) * size, 0.8);
  }

  /** Uma faísca que escapa girando. */
  private ember(height: number, force: number) {
    const { world } = this.owner;
    const angle = dice.range(0, TAU);
    const radius = lerp(0.15, 0.6, height / HEIGHT);
    const { x, z } = world.lean.undo(this.object.position.clone());
    world.particles.spark({
      position: world.lean.apply(new Vector3(x + Math.cos(angle) * radius, height, z)),
      velocity: new Vector3(-Math.sin(angle) * 2 * force, dice.range(0.5, 2) * force, 0),
      life: dice.range(0.3, 0.7),
      size: dice.range(0.03, 0.09),
      material: dice.pick(EMBERS),
    });
  }
}
