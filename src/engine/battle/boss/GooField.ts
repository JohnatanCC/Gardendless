import {
  BackSide,
  DataTexture,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  RedFormat,
  ShaderMaterial,
} from 'three';
import { clamp, damp } from '@/core/math';
import type { Slime } from '@/domain/battle/types';
import { gridDepth, gridWidth } from '@/domain/grid';
import type { Frame } from '../../frame';
import type { GardenWorld } from '../../world/GardenWorld';

/** Nos últimos segundos, a poça encolhe até sumir. */
const DRYING = 3.5;
/** Um quadrado de folga em cada lado, para a borda da poça não ser cortada. */
const MARGIN = 1;

const vertexShader = `
  varying vec2 vPoint; uniform vec2 uSize;
  void main() { vPoint = uv * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

/** A borda recortada, o brilho molhado e as bolhas saem de um ruído só. `vPoint` é contado em quadrados. */
const fragmentShader = `
  uniform sampler2D uWet; uniform vec2 uSize; uniform float uTime;
  varying vec2 vPoint;
  float spot(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(spot(i), spot(i + vec2(1., 0.)), f.x), mix(spot(i + vec2(0., 1.)), spot(i + 1.), f.x), f.y);
  }
  void main() {
    vec2 wobble = vec2(noise(vPoint * 2.3), noise(vPoint * 2.3 + 40.)) - .5;
    float wet = texture2D(uWet, (vPoint + wobble * .5) / uSize).r;
    float fill = wet + (noise(vPoint * 4.6 + 9.) - .5) * .28;
    float a = fwidth(fill) + .004, shape = smoothstep(.5 - a, .5 + a, fill);
    if (shape < .01) discard;
    float flow = noise(vPoint * vec2(2.6, 3.4) + vec2(uTime * .12, sin(uTime * .3) * .3));
    vec3 color = mix(vec3(.20, .30, .035), vec3(.33, .46, .06), smoothstep(.42, .5, flow));
    color = mix(color, vec3(.60, .74, .17), smoothstep(.77, .80, flow));
    color = mix(vec3(.075, .125, .012), color, smoothstep(.56, .60, fill));
    gl_FragColor = vec4(color, shape * .93);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** A gosma no gramado. As regras dizem quais quadrados estão molhados; aqui eles viram uma poça só. */
export class GooField {
  readonly object: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly cols: number;
  private readonly rows: number;
  private readonly wet: Float32Array;
  private readonly pixels: Uint8Array<ArrayBuffer>;
  private readonly texture: DataTexture;

  constructor(world: GardenWorld) {
    const { grid } = world.map;
    this.cols = grid.cols + 2 * MARGIN;
    this.rows = grid.rows + 2 * MARGIN;
    this.wet = new Float32Array(this.cols * this.rows);
    this.pixels = new Uint8Array(this.cols * this.rows);
    this.texture = new DataTexture(this.pixels, this.cols, this.rows, RedFormat);
    this.texture.unpackAlignment = 1;
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
    const material = new ShaderMaterial({
      transparent: true,
      side: BackSide,
      depthWrite: false,
      uniforms: {
        uWet: { value: this.texture },
        uSize: { value: [this.cols, this.rows] },
        uTime: world.time,
      },
      vertexShader,
      fragmentShader,
    });
    const width = gridWidth(grid) + 2 * MARGIN * grid.tile;
    const depth = gridDepth(grid) + 2 * MARGIN * grid.tile;
    // virado de costas, o começo da imagem é a fileira do fundo, que é como as regras contam
    const plane = new PlaneGeometry(width, depth).rotateX(Math.PI / 2);
    this.object = new Mesh(plane, material);
    this.object.position.y = 0.021;
    this.object.visible = false;
  }

  update({ dt }: Frame, slime: readonly Slime[]) {
    if (!slime.length && !this.object.visible) return;
    const goals = new Float32Array(this.wet.length);
    for (const { col, row, left } of slime) {
      goals[(row + MARGIN) * this.cols + col + MARGIN] = clamp(left / DRYING, 0, 1);
    }
    let most = 0;
    this.wet.forEach((value, i) => {
      const next = damp(value, goals[i], 5, dt);
      this.wet[i] = next;
      this.pixels[i] = next * 255;
      most = Math.max(most, next);
    });
    this.texture.needsUpdate = true;
    this.object.visible = most > 0.01;
  }

  dispose() {
    this.texture.dispose();
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
